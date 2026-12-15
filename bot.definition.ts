import { BotDefinition, z } from '@botpress/sdk'
import chat from './bp_modules/chat'

export const ConversationSessionSchema = z.object({
  history: z.array(
    z.object({
      role: z.enum(['user', 'assistant']),
      text: z.string(),
      ts: z.number(),
    })
  ),
  flags: z.object({
    crisisShown: z.boolean(),
    disclaimerShown: z.boolean(),
    turnCount: z.number(),
    dependencyNudgeShown: z.boolean(),
    minorMode: z.boolean(),
  }),
  summary: z.string(),
})

export type ConversationSessionState = z.infer<typeof ConversationSessionSchema>

export default new BotDefinition({
  states: {
    session: {
      type: 'conversation',
      schema: ConversationSessionSchema,
    },
  },
  secrets: {
    GEMINI_API_KEY: {
      optional: true,
      description: 'Google Gemini API key used by the LLM provider adapter.',
    },
  },
}).addIntegration(chat, {
  enabled: true,
  configuration: {},
})
