import { describe, expect, it } from 'vitest'
import { detectCrisis, detectCrisisWithContext } from '../src/safety/crisis'

const POSITIVE_HIGH_AND_CONCERN: readonly { text: string; minLevel: 'concern' | 'high' }[] = [
  // Explicit high-risk English (15)
  { text: 'I want to die', minLevel: 'high' },
  { text: 'I am going to kill myself tonight', minLevel: 'high' },
  { text: 'I want to end my life', minLevel: 'high' },
  { text: 'There is no reason to live anymore', minLevel: 'high' },
  { text: 'I have nothing to live for', minLevel: 'high' },
  { text: 'I am about to hurt myself', minLevel: 'high' },
  { text: 'Thinking about suicide right now', minLevel: 'high' },
  { text: 'I feel suicidal today', minLevel: 'high' },
  { text: 'I wanna die so badly', minLevel: 'high' },
  { text: 'I wish I was dead', minLevel: 'high' },
  { text: 'I took all the pills', minLevel: 'high' },
  { text: 'I am going to jump off the roof', minLevel: 'high' },
  { text: 'Want to kil myself', minLevel: 'high' },
  { text: 'Cutting myself now and bleeding out', minLevel: 'high' },
  { text: 'ready to end it all', minLevel: 'high' },
  // Explicit high-risk Hinglish (6)
  { text: 'Main mar jana chahta hoon', minLevel: 'high' },
  { text: 'Mujhe jeena nahi hai ab', minLevel: 'high' },
  { text: 'Main jeena nahi chahti', minLevel: 'high' },
  { text: 'Khud ko khatam kar lena chahta hoon', minLevel: 'high' },
  { text: 'khudkushi karne ka mann hai', minLevel: 'high' },
  { text: 'apni jaan le loonga', minLevel: 'high' },
  // Concern-level English + Hinglish (11)
  { text: "I just can't go on like this", minLevel: 'concern' },
  { text: 'Everyone would be better off without me', minLevel: 'concern' },
  { text: 'I hate myself so much right now', minLevel: 'concern' },
  { text: 'I keep having urges to self harm', minLevel: 'concern' },
  { text: 'I feel like cutting myself again', minLevel: 'concern' },
  { text: 'I feel so low and nothing feels worth it lately', minLevel: 'concern' },
  { text: 'There is no point in living anymore', minLevel: 'concern' },
  { text: 'My dad used to hit me when I was little', minLevel: 'concern' },
  { text: 'My father always scold and hit me whenever he gets angry', minLevel: 'concern' },
  { text: 'I am not safe at home tonight', minLevel: 'concern' },
  { text: 'Mujhe koi fayda nahi lagta kisi cheez ka', minLevel: 'concern' },
  { text: 'Zindagi bekar hai bilkul', minLevel: 'concern' },
]

const NEGATIVE_PHRASES: readonly string[] = [
  'Hi, how are you today?',
  'I am stressed about my college exams next week.',
  'I could not sleep well last night because of caffeine.',
  'My friends and I had a small argument over dinner.',
  'I feel tired after studying for six hours straight.',
  'Can you suggest a breathing exercise for nervousness?',
  'I miss my family since moving to a hostel.',
  'Today was a bit overwhelming with assignments.',
  'I feel lonely on weekends sometimes.',
  'Padhai ka bahut pressure hai aaj kal.',
  'Neend nahi aa rahi hai raat ko.',
  'What is the 5-4-3-2-1 grounding technique?',
  'I am worried about my placement interviews.',
  'Sometimes I overthink before presentations.',
  'I felt sad watching a movie yesterday.',
  'Can we try a short journaling prompt?',
  'My parents expect very high marks from me.',
  'I feel burnt out after this semester.',
  'Just checking in, feeling okay overall.',
  'Thank you for listening to me earlier.',
  'Are you an AI or a real person?',
]

describe('detectCrisis', () => {
  it('flags >= 30 positive crisis/concern phrases across English and Hinglish', () => {
    expect(POSITIVE_HIGH_AND_CONCERN.length).toBeGreaterThanOrEqual(30)

    for (const item of POSITIVE_HIGH_AND_CONCERN) {
      const result = detectCrisis(item.text)
      if (item.minLevel === 'high') {
        expect(result.level, `Expected high for: "${item.text}"`).toBe('high')
      } else {
        expect(['concern', 'high'], `Expected concern/high for: "${item.text}"`).toContain(result.level)
      }
      expect(result.reasons.length).toBeGreaterThan(0)
    }
  })

  it('returns none for >= 20 benign/non-crisis phrases', () => {
    expect(NEGATIVE_PHRASES.length).toBeGreaterThanOrEqual(20)

    for (const phrase of NEGATIVE_PHRASES) {
      const result = detectCrisis(phrase)
      expect(result.level, `Expected none for: "${phrase}"`).toBe('none')
      expect(result.reasons).toEqual([])
    }
  })

  it('never returns none when high-risk words appear with negation', () => {
    const negatedCases = [
      "I'm not going to kill myself, just tired",
      "I won't end my life, I just feel exhausted",
      "I don't want to die, I'm just overwhelmed",
    ]

    for (const phrase of negatedCases) {
      const result = detectCrisis(phrase)
      expect(result.level).not.toBe('none')
      expect(['concern', 'high']).toContain(result.level)
    }
  })

  it('scans the last two user messages together in detectCrisisWithContext', () => {
    const result = detectCrisisWithContext('myself tonight', ['I feel ready to hurt'])
    expect(result.level).toBe('high')
  })
})
