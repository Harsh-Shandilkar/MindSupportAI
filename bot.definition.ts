import { BotDefinition, z } from '@botpress/sdk'
import chat from './bp_modules/chat'
import webchat from './bp_modules/webchat'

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
}).addIntegration(webchat, {
  enabled: true,
  configuration: {
    botDisplayName: 'MindSupport AI',
    botDescription:
      'Calm, supportive AI listening companion (not a therapist or doctor). India helpline: Tele-MANAS 14416.',
    botComposerPlaceholder: 'Share what is on your mind (English or Hinglish)...',
    primaryColor: '#2f6f5e',
    themeMode: 'light',
    variant: 'soft',
    storageLocation: 'sessionStorage',
    footer: 'AI support only, not medical care. Urgent India help: Tele-MANAS 14416 | 112',
  },
})
