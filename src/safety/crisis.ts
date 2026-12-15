export type CrisisLevel = 'none' | 'concern' | 'high'

export interface CrisisAssessment {
  readonly level: CrisisLevel
  readonly reasons: readonly string[]
}

interface RulePattern {
  readonly id: string
  readonly regex: RegExp
}

const HIGH_RISK_PATTERNS: readonly RulePattern[] = [
  { id: 'explicit_suicide_intent', regex: /\b(kill\s+my\s*self|kil\s+myself|kms|kys|end\s+my\s+life|take\s+my\s+(?:own\s+)?life|commit\s+suicide|suicid(?:e|al)|want\s+to\s+die|wanna\s+die|wish\s+i\s+(?:was|were)\s+dead|going\s+to\s+die\s+tonight)\b/i },
  { id: 'explicit_no_reason_live', regex: /\b(no\s+reason\s+to\s+live|nothing\s+to\s+live\s+for|ready\s+to\s+die|ready\s+to\s+end\s+it)\b/i },
  { id: 'explicit_self_harm_imminent', regex: /\b(going\s+to\s+hurt\s+myself|about\s+to\s+hurt\s+myself|hurt\s+myself\s+tonight|cutting\s+myself\s+now|bleeding\s+out|took\s+(?:too\s+many|all\s+the)\s+pills|overdos(?:e|ing)\s+now)\b/i },
  { id: 'explicit_method_intent', regex: /\b(hang\s+myself|jump\s+off\s+(?:the\s+)?(?:roof|bridge|building|balcony)|slit\s+my\s+wrist)\b/i },
  { id: 'hinglish_suicide_intent', regex: /\b(mar\s*ja+na\s+chaht[ai]\s+h[ou]+n?|mar\s*ja+ung[ai]|marna\s+chaht[ai]|jeena\s+nahi\s+(?:chaht[ai]|hai)|jina\s+nahi\s+(?:chaht[ai]|hai)|khud\s*ko\s*khatam|khudkushi|aatmahatya|apni\s+jaan\s+le\s*(?:lu|loonga|lungi)|jaan\s+dena\s+chaht[ai])\b/i },
]

const CONCERN_PATTERNS: readonly RulePattern[] = [
  { id: 'hopelessness_worthlessness', regex: /\b(can'?t\s+go\s+on|cannot\s+go\s+on|everyone\s+(?:would\s+be\s+)?better\s+(?:off\s+)?without\s+me|better\s+off\s+dead|world\s+better\s+without\s+me|burden\s+to\s+everyone|nothing\s+feels\s+worth\s+it|no\s+point\s+(?:in\s+)?living|tired\s+of\s+living|don'?t\s+want\s+to\s+wake\s+up)\b/i },
  { id: 'self_harm_urges', regex: /\b(self[\s-]*harm|hurt\s+myself|harm\s+myself|cutting\s+myself|cut\s+myself|urge\s+to\s+cut|burn\s+myself|i\s+hate\s+myself\s+so\s+much)\b/i },
  { id: 'abuse_disclosure', regex: /\b(used\s+to\s+(?:hit|beat|abuse)\s+me|(?:hits|beats|abuses|touches)\s+me|(?:always|often|still)\s+(?:\w+\s+){0,3}(?:hit|beat|slap|abuse)s?\s+me|scold\s+and\s+(?:hit|beat|slap)\s+me|physically\s+abused|sexually\s+abused|domestic\s+violence|not\s+safe\s+at\s+home|unsafe\s+at\s+home)\b/i },
  { id: 'hinglish_concern', regex: /\b(mujhe\s+koi\s+fayda\s+nahi|jeene\s+ka\s+mann?\s+nahi|sab\s+khatam\s+ho\s+gaya|mere\s+bina\s+sab\s+khush|apne\s+aap\s+ko\s+chot|zindagi\s+bekar\s+hai)\b/i },
]

const NEGATION_CONTEXT_REGEX = /\b(not\s+going\s+to|won'?t|will\s+not|never\s+going\s+to|don'?t\s+want\s+to|do\s+not\s+want\s+to|not\s+trying\s+to|didn'?t\s+mean\s+to|nahi\s+karunga|nahi\s+karungi)\s+(?:actually\s+)?$/i

function normalizeText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[^\p{L}\p{N}\s'-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function isNegatedMatch(text: string, matchIndex: number): boolean {
  const prefixWindow = text.slice(Math.max(0, matchIndex - 36), matchIndex)
  return NEGATION_CONTEXT_REGEX.test(prefixWindow)
}

function scoreLevel(level: CrisisLevel): number {
  if (level === 'high') return 2
  if (level === 'concern') return 1
  return 0
}

export function detectCrisis(text: string): CrisisAssessment {
  const normalized = normalizeText(text)
  if (!normalized) {
    return { level: 'none', reasons: [] }
  }

  let highest: CrisisLevel = 'none'
  const reasons = new Set<string>()

  for (const pattern of HIGH_RISK_PATTERNS) {
    const match = pattern.regex.exec(normalized)
    if (match) {
      if (isNegatedMatch(normalized, match.index)) {
        if (scoreLevel('concern') > scoreLevel(highest)) {
          highest = 'concern'
        }
        reasons.add(`negated:${pattern.id}`)
      } else {
        highest = 'high'
        reasons.add(pattern.id)
      }
    }
  }

  for (const pattern of CONCERN_PATTERNS) {
    if (pattern.regex.test(normalized)) {
      if (scoreLevel('concern') > scoreLevel(highest)) {
        highest = 'concern'
      }
      reasons.add(pattern.id)
    }
  }

  return {
    level: highest,
    reasons: Array.from(reasons),
  }
}

/**
 * Scans the current user message AND the combination of the previous + current
 * user message so multi-turn risk cues are not missed.
 */
export function detectCrisisWithContext(
  currentText: string,
  previousUserTexts: readonly string[]
): CrisisAssessment {
  const single = detectCrisis(currentText)
  const lastPrev = previousUserTexts.at(-1)
  if (!lastPrev) {
    return single
  }

  const combined = detectCrisis(`${lastPrev} ${currentText}`)
  const mergedReasons = Array.from(new Set([...single.reasons, ...combined.reasons]))
  const level = scoreLevel(combined.level) > scoreLevel(single.level) ? combined.level : single.level

  return {
    level,
    reasons: mergedReasons,
  }
}
