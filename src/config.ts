export interface AppConfig {
  readonly llmProvider: 'gemini'
  readonly geminiModel: string
  readonly geminiApiBaseUrl: string
  readonly llmTimeoutMs: number
  readonly llmMaxRetries: number
  readonly temperature: number
  readonly maxOutputTokens: number
  readonly maxHistoryTurns: number
  readonly maxReplySentences: number
  readonly maxInputChars: number
  readonly maxSummaryWords: number
  readonly topKnowledgeCards: number
  readonly enableRollingSummary: boolean
}

export const CONFIG: AppConfig = {
  llmProvider: 'gemini',
  geminiModel: 'gemini-2.5-flash',
  geminiApiBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
  llmTimeoutMs: 15_000,
  llmMaxRetries: 1,
  temperature: 0.7,
  maxOutputTokens: 320,
  maxHistoryTurns: 12,
  maxReplySentences: 5,
  maxInputChars: 2_000,
  maxSummaryWords: 80,
  topKnowledgeCards: 3,
  enableRollingSummary: true,
}
