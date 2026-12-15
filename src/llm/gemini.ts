import { CONFIG } from '../config'

export interface ChatTurn {
  readonly role: 'user' | 'assistant'
  readonly text: string
}

export interface GenerateReplyRequest {
  readonly system: string
  readonly messages: readonly ChatTurn[]
  readonly apiKey: string | undefined
  readonly temperature?: number
  readonly maxOutputTokens?: number
}

export type GenerateReplyResult =
  | { readonly ok: true; readonly text: string }
  | { readonly ok: false; readonly reason: 'missing_api_key' | 'timeout' | 'http_error' | 'empty_response' | 'network_error' }

interface GeminiResponsePayload {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>
    }
  }>
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || (status >= 500 && status <= 599)
}

async function callGeminiOnce(
  request: GenerateReplyRequest
): Promise<GenerateReplyResult & { readonly retryable?: boolean }> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), CONFIG.llmTimeoutMs)

  try {
    const endpoint = `${CONFIG.geminiApiBaseUrl}/models/${encodeURIComponent(CONFIG.geminiModel)}:generateContent`
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': request.apiKey ?? '',
      },
      signal: controller.signal,
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: request.system }],
        },
        contents: request.messages.map((msg) => ({
          role: msg.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: msg.text }],
        })),
        generationConfig: {
          temperature: request.temperature ?? CONFIG.temperature,
          maxOutputTokens: request.maxOutputTokens ?? CONFIG.maxOutputTokens,
        },
      }),
    })

    if (!response.ok) {
      return {
        ok: false,
        reason: 'http_error',
        retryable: isRetryableStatus(response.status),
      }
    }

    const data = (await response.json()) as GeminiResponsePayload
    const text = data.candidates?.[0]?.content?.parts
      ?.map((part) => part.text ?? '')
      .join('')
      .trim()

    if (!text) {
      return { ok: false, reason: 'empty_response', retryable: false }
    }

    return { ok: true, text }
  } catch (error) {
    const isAbort = error instanceof Error && error.name === 'AbortError'
    return {
      ok: false,
      reason: isAbort ? 'timeout' : 'network_error',
      retryable: true,
    }
  } finally {
    clearTimeout(timeout)
  }
}

export async function generateReply(request: GenerateReplyRequest): Promise<GenerateReplyResult> {
  if (!request.apiKey || !request.apiKey.trim()) {
    return { ok: false, reason: 'missing_api_key' }
  }

  let lastResult = await callGeminiOnce(request)
  if (lastResult.ok) {
    return lastResult
  }

  for (let attempt = 0; attempt < CONFIG.llmMaxRetries; attempt++) {
    if (!lastResult.retryable) {
      break
    }
    lastResult = await callGeminiOnce(request)
    if (lastResult.ok) {
      return lastResult
    }
  }

  return { ok: false, reason: lastResult.reason }
}
