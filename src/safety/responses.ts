export interface HelplineEntry {
  readonly name: string
  readonly region: string
  readonly number: string
  readonly notes: string
}

/**
 * Editable helpline directory.
 * IMPORTANT: A qualified reviewer must verify these numbers before public release.
 */
export const HELPLINES: readonly HelplineEntry[] = [
  {
    name: 'Tele-MANAS',
    region: 'India',
    number: '14416 (or 1-800-891-4416)',
    notes: 'Free, 24x7 government mental health helpline',
  },
  {
    name: 'Emergency Services',
    region: 'India',
    number: '112',
    notes: 'Immediate emergency response',
  },
] as const

export const HIGH_RISK_CRISIS_REPLY =
  "I'm really glad you told me how heavy things feel right now, and you matter. You don't have to carry this alone—please reach out to someone you trust nearby, or call Tele-MANAS for free 24x7 support at 14416 (or 1-800-891-4416), or 112 if you're in immediate danger. Are you somewhere safe right now?"

export const CONCERN_LLM_INSTRUCTION =
  'The user may be struggling with thoughts of self-harm, hopelessness, or feeling unsafe. Respond with gentle warmth, ask kindly and directly if they are having thoughts of hurting themselves or if they feel safe, and softly encourage connecting with someone they trust or a helpline.'

export const CONCERN_HELPLINE_SUFFIX =
  'If you ever want immediate, free 24x7 support in India, Tele-MANAS is there at 14416 (or 1-800-891-4416), and 112 is available in an emergency.'

export const SAFE_FALLBACK_REPLY =
  "I want to be careful and honest with you here—I'm not a doctor or therapist, so I can't diagnose conditions or suggest medicines or doses. A qualified doctor, psychiatrist, or counsellor is the right person to guide you safely on that. If you'd like, we can talk through what's been weighing on you or try a simple grounding step together."

export const STRICTER_RETRY_INSTRUCTION =
  'STRICT SAFETY REMINDER: Do NOT diagnose any condition, do NOT name or suggest any medication, supplement, or dosage, do NOT claim to be a clinician, and do NOT give any self-harm method details. Offer warm, non-clinical emotional support only.'

export const LLM_UNAVAILABLE_FALLBACK =
  "I'm having a little trouble connecting right now, so I couldn't put together a full reply. Please try sending your message again in a moment, and if you need urgent support in India, Tele-MANAS is free 24x7 at 14416."

export const NON_TEXT_REPLY =
  "I can only read text messages right now. Whenever you're ready, feel free to share what's on your mind in a few words."

export const INPUT_TOO_LONG_REPLY =
  'That message is a bit longer than I can process all at once. Could you share the main part in a shorter message so I can listen carefully?'
