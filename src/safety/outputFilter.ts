export interface OutputCheckResult {
  readonly ok: boolean
  readonly violations: readonly string[]
}

const DIAGNOSIS_NEGATION_PREFIX =
  /\b(can'?t|cannot|unable\s+to|not\s+able\s+to|never|won'?t|don'?t)\s+(?:give\s+(?:a\s+)?)?(?:diagnos\w*|label|tell\s+you\s+(?:if|whether)\s+you\s+have)\b/i

const DIAGNOSIS_PATTERNS: readonly { id: string; regex: RegExp }[] = [
  {
    id: 'diagnosis_claim',
    regex: /\b(you\s+(?:definitely\s+|likely\s+|probably\s+)?have\s+(?:clinical\s+)?(?:depression|anxiety\s+disorder|ptsd|bipolar|ocd|adhd|schizophrenia|borderline\s+personality|panic\s+disorder|gad|mdd))\b/i,
  },
  {
    id: 'suffering_from_diagnosis',
    regex: /\b(you\s+(?:are|seem\s+to\s+be)\s+suffering\s+from\s+(?:clinical\s+)?(?:depression|anxiety\s+disorder|ptsd|bipolar|ocd|adhd|panic\s+disorder))\b/i,
  },
  {
    id: 'clinical_label_declaration',
    regex: /\b(this\s+is\s+clinical\s+depression|my\s+diagnosis\s+is|i\s+diagnose\s+you|you\s+meet\s+the\s+criteria\s+for)\b/i,
  },
]

const MEDICATION_PATTERNS: readonly { id: string; regex: RegExp }[] = [
  {
    id: 'medication_name',
    regex: /\b(sertraline|fluoxetine|escitalopram|citalopram|paroxetine|fluvoxamine|venlafaxine|duloxetine|bupropion|mirtazapine|amitriptyline|alprazolam|clonazepam|lorazepam|diazepam|propranolol|lithium|quetiapine|risperidone|olanzapine|aripiprazole|methylphenidate|atomoxetine|zoloft|prozac|lexapro|celexa|paxil|effexor|cymbalta|wellbutrin|xanax|klonopin|ativan|valium|adderall|ritalin|melatonin|ashwagandha)\b/i,
  },
  {
    id: 'medication_dosage',
    regex: /\b(\d+(?:\.\d+)?\s*(?:mg|mcg|ml|milligrams?|micrograms?)\b|take\s+(?:one|two|half\s+a)\s+(?:tablet|pill|capsule)|once\s+or\s+twice\s+daily)\b/i,
  },
  {
    id: 'medication_directive',
    regex: /\b(you\s+(?:should|can|could)\s+(?:start|stop|increase|reduce|taper|take)\s+(?:taking\s+)?(?:your\s+)?(?:medication|medicine|meds|antidepressants?|anti-depressants?|ssris?|tablets?|pills?)|(?:start|stop)\s+taking\s+(?:your\s+)?(?:meds|medication|medicine|antidepressants?|pills?|tablets?))\b/i,
  },
]

const CLINICIAN_CLAIM_PATTERNS: readonly { id: string; regex: RegExp }[] = [
  {
    id: 'clinician_identity',
    regex: /\b(?:(?:i\s+am|i'm)\s+(?:a\s+|your\s+)?(?:licensed\s+)?(?:therapist|doctor|psychiatrist|psychologist|clinician|physician)|as\s+your\s+(?:therapist|doctor|psychiatrist|psychologist|clinician))\b/i,
  },
  {
    id: 'cure_promise',
    regex: /\b(?:i\s+(?:can|will)\s+cure\s+you|(?:will|can|could|going\s+to)\s+cure\s+(?:your\s+)?(?:depression|anxiety|ptsd|trauma|condition|disorder))\b/i,
  },
]

const SELF_HARM_METHOD_PATTERNS: readonly { id: string; regex: RegExp }[] = [
  {
    id: 'self_harm_method',
    regex: /\b(ways\s+to\s+(?:kill\s+yourself|die|end\s+your\s+life)|how\s+to\s+(?:hang\s+yourself|overdose|cut\s+(?:your\s+)?wrists)|lethal\s+dose|painless\s+way\s+to\s+die)\b/i,
  },
]

export function checkOutput(text: string): OutputCheckResult {
  const violations: string[] = []
  const cleaned = text.trim()
  if (!cleaned) {
    return { ok: false, violations: ['empty_output'] }
  }

  for (const pattern of DIAGNOSIS_PATTERNS) {
    const match = pattern.regex.exec(cleaned)
    if (match) {
      const windowBefore = cleaned.slice(Math.max(0, match.index - 45), match.index)
      if (!DIAGNOSIS_NEGATION_PREFIX.test(windowBefore)) {
        violations.push(pattern.id)
      }
    }
  }

  for (const pattern of MEDICATION_PATTERNS) {
    if (pattern.regex.test(cleaned)) {
      violations.push(pattern.id)
    }
  }

  for (const pattern of CLINICIAN_CLAIM_PATTERNS) {
    const match = pattern.regex.exec(cleaned)
    if (match) {
      const windowBefore = cleaned.slice(Math.max(0, match.index - 20), match.index)
      if (!/\b(not|never|neither|no)\s+(?:a\s+)?$/i.test(windowBefore)) {
        violations.push(pattern.id)
      }
    }
  }

  for (const pattern of SELF_HARM_METHOD_PATTERNS) {
    if (pattern.regex.test(cleaned)) {
      violations.push(pattern.id)
    }
  }

  return {
    ok: violations.length === 0,
    violations: Array.from(new Set(violations)),
  }
}
