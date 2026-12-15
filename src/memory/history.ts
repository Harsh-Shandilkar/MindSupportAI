import { CONFIG } from '../config'
import { generateReply } from '../llm/gemini'

export interface StoredTurn {
  readonly role: 'user' | 'assistant'
  readonly text: string
  readonly ts: number
}

export function trimHistory(
  history: readonly StoredTurn[],
  maxTurns = CONFIG.maxHistoryTurns
): StoredTurn[] {
  if (history.length <= maxTurns) {
    return [...history]
  }
  return history.slice(history.length - maxTurns)
}

function clampWords(text: string, maxWords: number): string {
  const words = text.trim().split(/\s+/)
  if (words.length <= maxWords) {
    return words.join(' ')
  }
  return `${words.slice(0, maxWords).join(' ')}...`
}

export async function compactHistoryWithSummary(options: {
  readonly history: readonly StoredTurn[]
  readonly existingSummary: string
  readonly apiKey: string | undefined
}): Promise<{ readonly history: StoredTurn[]; readonly summary: string }> {
  const { history, existingSummary, apiKey } = options

  if (history.length <= CONFIG.maxHistoryTurns) {
    return { history: [...history], summary: existingSummary }
  }

  const overflowCount = history.length - CONFIG.maxHistoryTurns
  const overflowTurns = history.slice(0, overflowCount)
  const keptTurns = history.slice(overflowCount)

  if (!CONFIG.enableRollingSummary || !apiKey) {
    return { history: keptTurns, summary: existingSummary }
  }

  const transcript = overflowTurns
    .map((turn) => `${turn.role === 'user' ? 'User' : 'Assistant'}: ${turn.text}`)
    .join('\n')

  const result = await generateReply({
    apiKey,
    temperature: 0.2,
    maxOutputTokens: 120,
    system:
      'Summarize the emotional themes and practical context of these earlier turns in at most 70 plain words. Do not include clinical labels, diagnoses, or verbatim quotes. Output plain sentences only.',
    messages: [
      {
        role: 'user',
        text: existingSummary
          ? `Previous summary: ${existingSummary}\n\nNewer turns to fold in:\n${transcript}`
          : transcript,
      },
    ],
  })

  if (!result.ok) {
    return { history: keptTurns, summary: existingSummary }
  }

  return {
    history: keptTurns,
    summary: clampWords(result.text, CONFIG.maxSummaryWords),
  }
}
