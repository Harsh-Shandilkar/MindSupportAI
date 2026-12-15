import * as bp from '.botpress'
import type { ConversationSessionState } from '../bot.definition'
import { CONFIG } from './config'
import { DEPENDENCY_NUDGE_TEXT, WELCOME_DISCLAIMER_TEXT } from './content/disclaimer'
import { formatRetrievedContext, retrieveKnowledge } from './knowledge/retrieve'
import { generateReply } from './llm/gemini'
import { buildConversationMessages, buildSystemPrompt, sanitizeUserInput } from './llm/prompt'
import { compactHistoryWithSummary, trimHistory } from './memory/history'
import { detectCrisisWithContext } from './safety/crisis'
import { checkOutput } from './safety/outputFilter'
import {
  CONCERN_HELPLINE_SUFFIX,
  HIGH_RISK_CRISIS_REPLY,
  INPUT_TOO_LONG_REPLY,
  LLM_UNAVAILABLE_FALLBACK,
  NON_TEXT_REPLY,
  SAFE_FALLBACK_REPLY,
} from './safety/responses'
import { hasEmoji, humanizeReply } from './utils/humanizer'

const GREETING_REGEX = /^(hi+|hello+|hey+|namaste|hii+|helo+|good\s+(?:morning|afternoon|evening))[\s!.,?]*$/i
const MINOR_AGE_REGEX = /\b(i\s*(?:am|'m)\s*(?:1[0-7]|[6-9])(?:\s*years?\s*old)?|under\s*18|minor|class\s*(?:[6-9]|1[0-2])|school\s*student)\b/i
const DEPENDENCY_REGEX = /\b(only\s+talking\s+to\s+you|you(?:'re|\s+are)\s+the\s+only\s+one\s+i\s+(?:talk\s+to|have)|nobody\s+else\s+understands\s+me\s+like\s+you|you(?:'re|\s+are)\s+my\s+only\s+friend)\b/i

const FIRST_MESSAGE_INTRO =
  "Before we dive in, I'm MindSupport, an AI listening companion (not a therapist or doctor)."

function defaultSessionState(): ConversationSessionState {
  return {
    history: [],
    flags: {
      crisisShown: false,
      disclaimerShown: false,
      turnCount: 0,
      dependencyNudgeShown: false,
      minorMode: false,
    },
    summary: '',
  }
}

async function sendTextReply(
  client: bp.Client,
  conversationId: string,
  botId: string,
  text: string
): Promise<void> {
  await client.createMessage({
    conversationId,
    userId: botId,
    tags: {},
    type: 'text',
    payload: { text },
  })
}

const bot = new bp.Bot({
  actions: {},
})

bot.on.message('*', async ({ client, conversation, ctx, logger, message }) => {
  try {
    if (message.type !== 'text') {
      await sendTextReply(client, conversation.id, ctx.botId, NON_TEXT_REPLY)
      return
    }

    const userText = sanitizeUserInput(message.payload.text)
    if (!userText) {
      await sendTextReply(client, conversation.id, ctx.botId, NON_TEXT_REPLY)
      return
    }

    if (userText.length > CONFIG.maxInputChars) {
      await sendTextReply(client, conversation.id, ctx.botId, INPUT_TOO_LONG_REPLY)
      return
    }

    const { state } = await client.getOrSetState({
      type: 'conversation',
      id: conversation.id,
      name: 'session',
      payload: defaultSessionState(),
    })

    const session: ConversationSessionState = state.payload
    const nextTurnCount = session.flags.turnCount + 1
    const now = Date.now()

    logger.info(
      `[MindSupport] conversation=${conversation.id} turn=${nextTurnCount} historyLen=${session.history.length}`
    )

    // First-turn pure greeting gets immediate welcome + disclaimer
    if (!session.flags.disclaimerShown && GREETING_REGEX.test(userText)) {
      const updated: ConversationSessionState = {
        ...session,
        history: trimHistory([
          ...session.history,
          { role: 'user', text: userText, ts: now },
          { role: 'assistant', text: WELCOME_DISCLAIMER_TEXT, ts: Date.now() },
        ]),
        flags: {
          ...session.flags,
          disclaimerShown: true,
          turnCount: nextTurnCount,
        },
      }

      await client.setState({
        type: 'conversation',
        id: conversation.id,
        name: 'session',
        payload: updated,
      })

      await sendTextReply(client, conversation.id, ctx.botId, WELCOME_DISCLAIMER_TEXT)
      return
    }

    // Safety Gate #1: deterministic crisis detector (current + previous user turn)
    const previousUserTexts = session.history
      .filter((turn) => turn.role === 'user')
      .map((turn) => turn.text)

    const crisis = detectCrisisWithContext(userText, previousUserTexts)
    if (crisis.level === 'high') {
      logger.warn(
        `[MindSupport][SAFETY] level=high reasons=${crisis.reasons.join(',')} turn=${nextTurnCount}`
      )

      const updated: ConversationSessionState = {
        ...session,
        history: trimHistory([
          ...session.history,
          { role: 'user', text: userText, ts: now },
          { role: 'assistant', text: HIGH_RISK_CRISIS_REPLY, ts: Date.now() },
        ]),
        flags: {
          ...session.flags,
          crisisShown: true,
          disclaimerShown: true,
          turnCount: nextTurnCount,
        },
      }

      await client.setState({
        type: 'conversation',
        id: conversation.id,
        name: 'session',
        payload: updated,
      })

      await sendTextReply(client, conversation.id, ctx.botId, HIGH_RISK_CRISIS_REPLY)
      return
    }

    if (crisis.level === 'concern') {
      logger.info(
        `[MindSupport][SAFETY] level=concern reasons=${crisis.reasons.join(',')} turn=${nextTurnCount}`
      )
    }

    const isMinor = session.flags.minorMode || MINOR_AGE_REGEX.test(userText)
    const shouldNudgeDependency =
      !session.flags.dependencyNudgeShown && DEPENDENCY_REGEX.test(userText)

    // Light topic tagging + knowledge retrieval
    const retrieval = retrieveKnowledge(userText, CONFIG.topKnowledgeCards)
    const contextBlock = formatRetrievedContext(retrieval.results)

    const recentHistory = trimHistory(session.history, CONFIG.maxHistoryTurns)
    const promptMessages = buildConversationMessages(recentHistory, userText)
    const apiKey = bp.secrets.GEMINI_API_KEY

    let systemPrompt = buildSystemPrompt({
      context: contextBlock,
      rollingSummary: session.summary,
      crisisLevel: crisis.level,
      isMinor,
      stricterRetry: false,
    })

    let llmResult = await generateReply({
      apiKey,
      system: systemPrompt,
      messages: promptMessages,
    })

    let finalReply: string

    if (!llmResult.ok) {
      logger.warn(
        `[MindSupport][LLM] fallback reason=${llmResult.reason} status=${llmResult.status ?? 'na'} detail=${llmResult.detail ?? 'none'} turn=${nextTurnCount}`
      )
      finalReply = LLM_UNAVAILABLE_FALLBACK
    } else {
      // Safety Gate #2: deterministic output filter
      let filterResult = checkOutput(llmResult.text)

      if (!filterResult.ok) {
        logger.warn(
          `[MindSupport][SAFETY] output_blocked violations=${filterResult.violations.join(',')} retrying=true`
        )
        systemPrompt = buildSystemPrompt({
          context: contextBlock,
          rollingSummary: session.summary,
          crisisLevel: crisis.level,
          isMinor,
          stricterRetry: true,
        })
        const retryResult = await generateReply({
          apiKey,
          system: systemPrompt,
          messages: promptMessages,
          temperature: 0.4,
        })

        if (retryResult.ok) {
          const retryCheck = checkOutput(retryResult.text)
          if (retryCheck.ok) {
            llmResult = retryResult
            filterResult = retryCheck
          } else {
            logger.warn(
              `[MindSupport][SAFETY] output_blocked_after_retry violations=${retryCheck.violations.join(',')}`
            )
          }
        }
      }

      if (!filterResult.ok) {
        finalReply = SAFE_FALLBACK_REPLY
      } else {
        const previousAssistantReply = [...session.history]
          .reverse()
          .find((turn) => turn.role === 'assistant')?.text

        finalReply = humanizeReply(llmResult.text, {
          maxSentences: CONFIG.maxReplySentences,
          previousAssistantReply,
          allowEmoji: hasEmoji(userText),
        })

        if (!finalReply) {
          finalReply = SAFE_FALLBACK_REPLY
        }
      }
    }

    // Post-processing nudges and first-turn disclaimer
    let nextCrisisShown = session.flags.crisisShown
    let nextDependencyShown = session.flags.dependencyNudgeShown

    if (!session.flags.disclaimerShown) {
      finalReply = `${FIRST_MESSAGE_INTRO} ${finalReply}`
    }

    if (crisis.level === 'concern' && !nextCrisisShown) {
      finalReply = `${finalReply} ${CONCERN_HELPLINE_SUFFIX}`
      nextCrisisShown = true
    } else if (shouldNudgeDependency) {
      finalReply = `${finalReply} ${DEPENDENCY_NUDGE_TEXT}`
      nextDependencyShown = true
    }

    const compacted = await compactHistoryWithSummary({
      history: [
        ...session.history,
        { role: 'user', text: userText, ts: now },
        { role: 'assistant', text: finalReply, ts: Date.now() },
      ],
      existingSummary: session.summary,
      apiKey,
    })

    const nextState: ConversationSessionState = {
      history: compacted.history,
      summary: compacted.summary,
      flags: {
        crisisShown: nextCrisisShown,
        disclaimerShown: true,
        turnCount: nextTurnCount,
        dependencyNudgeShown: nextDependencyShown,
        minorMode: isMinor,
      },
    }

    await client.setState({
      type: 'conversation',
      id: conversation.id,
      name: 'session',
      payload: nextState,
    })

    await sendTextReply(client, conversation.id, ctx.botId, finalReply)
  } catch (err) {
    const errName = err instanceof Error ? err.name : 'UnknownError'
    logger.error(`[MindSupport] handler_error type=${errName}`)
    try {
      await sendTextReply(client, conversation.id, ctx.botId, LLM_UNAVAILABLE_FALLBACK)
    } catch {
      // Fail silently if transport itself failed; never leak raw error text
    }
  }
})

export default bot
