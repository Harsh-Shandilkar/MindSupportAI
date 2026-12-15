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
  | {
      readonly ok: false
      readonly reason: 'missing_api_key' | 'timeout' | 'http_error' | 'empty_response' | 'network_error'
      readonly status?: number
      readonly detail?: string
    }

interface GeminiResponsePayload {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string; thought?: boolean }>
    }
  }>
  error?: {
    message?: string
    status?: string
  }
}

interface ListModelsPayload {
  models?: Array<{
    name?: string
    supportedGenerationMethods?: string[]
  }>
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || (status >= 500 && status <= 599)
}

function buildGenerateUrl(baseUrl: string, model: string, apiKey: string): string {
  const cleanModel = model.replace(/^models\//, '')
  return `${baseUrl}/models/${encodeURIComponent(cleanModel)}:generateContent?key=${encodeURIComponent(apiKey.trim())}`
}

async function discoverFlashModel(apiKey: string): Promise<string | undefined> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 5_000)

  try {
    const url = `${CONFIG.geminiApiBaseUrl}/models?key=${encodeURIComponent(apiKey.trim())}`
    const response = await fetch(url, { method: 'GET', signal: controller.signal })
    if (!response.ok) {
      return undefined
    }
    const data = (await response.json()) as ListModelsPayload
    const candidates = (data.models ?? [])
      .filter(
        (m) =>
          typeof m.name === 'string' &&
          m.supportedGenerationMethods?.includes('generateContent')
      )
      .map((m) => (m.name ?? '').replace(/^models\//, ''))

    return (
      candidates.find((name) => /flash/i.test(name) && !/image|tts|audio|lite/i.test(name)) ??
      candidates.find((name) => /flash/i.test(name)) ??
      candidates[0]
    )
  } catch {
    return undefined
  } finally {
    clearTimeout(timeout)
  }
}

async function callGeminiEndpoint(
  endpoint: string,
  request: GenerateReplyRequest
): Promise<GenerateReplyResult & { readonly retryable?: boolean }> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), CONFIG.llmTimeoutMs)

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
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
      let detail = ''
      try {
        const errJson = (await response.json()) as GeminiResponsePayload
        detail = (errJson.error?.message ?? '').replace(/\s+/g, ' ').slice(0, 140)
      } catch {
        // Ignore parse failures on non-JSON error bodies
      }
      return {
        ok: false,
        reason: 'http_error',
        status: response.status,
        detail,
        retryable: isRetryableStatus(response.status),
      }
    }

    const data = (await response.json()) as GeminiResponsePayload
    const text = data.candidates?.[0]?.content?.parts
      ?.filter((part) => !part.thought)
      .map((part) => part.text ?? '')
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
  const apiKey = request.apiKey?.trim()
  if (!apiKey) {
    return { ok: false, reason: 'missing_api_key' }
  }

  // 1. Try primary + fallback models on Google AI Studio endpoint (?key= supports AIza... & AQ.Ab8...)
  let lastResult: GenerateReplyResult & { readonly retryable?: boolean } = {
    ok: false,
    reason: 'network_error',
  }

  for (const model of [CONFIG.geminiModel, ...CONFIG.geminiFallbackModels]) {
    const url = buildGenerateUrl(CONFIG.geminiApiBaseUrl, model, apiKey)
    lastResult = await callGeminiEndpoint(url, request)
    if (lastResult.ok) {
      return lastResult
    }
    if (
      lastResult.reason !== 'http_error' ||
      (lastResult.status !== 404 && (lastResult.status === undefined || !isRetryableStatus(lastResult.status)))
    ) {
      break
    }
  }

  // 2. If all configured models returned 404 on AI Studio, try dynamic ListModels discovery
  if (lastResult.reason === 'http_error' && lastResult.status === 404) {
    const discovered = await discoverFlashModel(apiKey)
    if (discovered && ![CONFIG.geminiModel, ...CONFIG.geminiFallbackModels].includes(discovered)) {
      const discoveredUrl = buildGenerateUrl(CONFIG.geminiApiBaseUrl, discovered, apiKey)
      const discoveredResult = await callGeminiEndpoint(discoveredUrl, request)
      if (discoveredResult.ok) {
        return discoveredResult
      }
      lastResult = discoveredResult
    }
  }

  // 3. If auth/endpoint mismatch (400/401/403/404), try Vertex AI Express Mode endpoint
  if (
    lastResult.reason === 'http_error' &&
    lastResult.status !== undefined &&
    [400, 401, 403, 404].includes(lastResult.status)
  ) {
    for (const model of [CONFIG.geminiModel, ...CONFIG.geminiFallbackModels]) {
      const vertexUrl = buildGenerateUrl(CONFIG.geminiVertexBaseUrl, model, apiKey)
      const vertexResult = await callGeminiEndpoint(vertexUrl, request)
      if (vertexResult.ok) {
        return vertexResult
      }
      lastResult = vertexResult
      if (vertexResult.status !== 404) {
        break
      }
    }
  }

  // 4. Bounded retry on transient 429 / 5xx / network errors
  const primaryUrl = buildGenerateUrl(CONFIG.geminiApiBaseUrl, CONFIG.geminiModel, apiKey)
  for (let attempt = 0; attempt < CONFIG.llmMaxRetries; attempt++) {
    if (!lastResult.retryable) {
      break
    }
    lastResult = await callGeminiEndpoint(primaryUrl, request)
    if (lastResult.ok) {
      return lastResult
    }
  }

  return {
    ok: false,
    reason: lastResult.reason,
    ...(lastResult.status !== undefined ? { status: lastResult.status } : {}),
    ...(lastResult.detail ? { detail: lastResult.detail } : {}),
  }
}
