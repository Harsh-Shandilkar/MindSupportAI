export interface AppConfig {
  readonly llmProvider: 'gemini'
  readonly geminiModel: string
  readonly geminiFallbackModels: readonly string[]
  readonly geminiApiBaseUrl: string
  readonly geminiVertexBaseUrl: string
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
  geminiModel: 'gemini-3.5-flash-lite',
  geminiFallbackModels: ['gemini-3.8-flash', 'gemini-flash-latest', 'gemini-3.5-flash'],
  geminiApiBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
  geminiVertexBaseUrl: 'https://aiplatform.googleapis.com/v1/publishers/google',
  llmTimeoutMs: 15_000,
  llmMaxRetries: 1,
  temperature: 0.7,
  maxOutputTokens: 1024,
  maxHistoryTurns: 12,
  maxReplySentences: 5,
  maxInputChars: 2_000,
  maxSummaryWords: 80,
  topKnowledgeCards: 3,
  enableRollingSummary: true,
}
