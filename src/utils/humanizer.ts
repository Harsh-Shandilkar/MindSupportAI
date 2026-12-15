import { CONFIG } from '../config'

export interface HumanizeOptions {
  readonly maxSentences?: number
  readonly previousAssistantReply?: string
  readonly allowEmoji?: boolean
}

const ALTERNATIVE_OPENINGS = [
  'Thank you for sharing that with me.',
  'That sounds genuinely heavy to carry.',
  'It makes sense that you are feeling this way.',
  'I am glad you put that into words.',
]

export function hasEmoji(text: string): boolean {
  return /\p{Extended_Pictographic}/u.test(text)
}

export function stripMarkdown(raw: string, allowEmoji = false): string {
  let cleaned = raw
    .replace(/\r\n/g, '\n')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*•]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/_([^_]+)_/g, '$1')
    .replace(/`([^`]+)`/g, '$1')

  if (!allowEmoji) {
    cleaned = cleaned.replace(/\p{Extended_Pictographic}/gu, '')
  }

  return cleaned.replace(/\n+/g, ' ').replace(/\s+/g, ' ').trim()
}

export function splitSentences(text: string): string[] {
  const matches = text.match(/[^.!?]+(?:[.!?]+|$)/g)
  if (!matches) {
    return []
  }
  return matches.map((s) => s.trim()).filter((s) => s.length > 0)
}

function getOpeningSignature(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .split(/\s+/)
    .slice(0, 3)
    .join(' ')
}

export function humanizeReply(raw: string, options: HumanizeOptions = {}): string {
  const maxSentences = options.maxSentences ?? CONFIG.maxReplySentences
  const cleaned = stripMarkdown(raw, options.allowEmoji ?? false)

  if (!cleaned) {
    return ''
  }

  const sentences = splitSentences(cleaned)
  if (sentences.length === 0) {
    return cleaned
  }

  const trimmed = sentences.slice(0, maxSentences)

  if (options.previousAssistantReply && trimmed.length > 0) {
    const prevSig = getOpeningSignature(options.previousAssistantReply)
    const currFirst = trimmed[0] ?? ''
    const currSig = getOpeningSignature(currFirst)

    if (prevSig && currSig === prevSig) {
      const alt = ALTERNATIVE_OPENINGS.find((candidate) => getOpeningSignature(candidate) !== prevSig)
      if (alt) {
        if (trimmed.length >= 2) {
          trimmed[0] = alt
        } else {
          trimmed[0] = `${alt} ${currFirst}`
        }
      }
    }
  }

  return trimmed.join(' ').trim()
}
