import { describe, expect, it } from 'vitest'
import { humanizeReply } from '../src/utils/humanizer'

describe('humanizeReply', () => {
  it('strips markdown headings, bold, italics, and bullet points', () => {
    const raw = `## Breathing Idea\n- **Slow inhale** for 4 seconds.\n* Hold gently.\n1. Breathe out slowly.`
    const result = humanizeReply(raw, { maxSentences: 5 })
    expect(result).not.toMatch(/[#*_`]/)
    expect(result).not.toMatch(/^\s*[-*\d]+\./m)
  })

  it('trims output to maxSentences and allows up to 7 sentences by default', () => {
    const raw =
      'One sentence here. Two sentence here. Three sentence here. Four sentence here. Five sentence here. Six sentence here.'
    const result = humanizeReply(raw, { maxSentences: 5 })
    const sentenceCount = result.match(/[^.!?]+[.!?]+/g)?.length ?? 0
    expect(sentenceCount).toBeLessThanOrEqual(5)
    expect(result).not.toContain('Six sentence here.')

    const seven = `${raw} Seven sentence here. Eight sentence here.`
    const defaultResult = humanizeReply(seven)
    const defaultCount = defaultResult.match(/[^.!?]+[.!?]+/g)?.length ?? 0
    expect(defaultCount).toBe(7)
    expect(defaultResult).not.toContain('Eight sentence here.')
  })

  it('strips emojis unless allowed', () => {
    const raw = 'I hear you 💙. Take a slow breath 🌟.'
    expect(humanizeReply(raw, { allowEmoji: false })).not.toMatch(/\p{Extended_Pictographic}/u)
    expect(humanizeReply(raw, { allowEmoji: true })).toContain('💙')
  })

  it('varies opening phrase if it matches the previous assistant reply', () => {
    const prev = 'It sounds like exams are weighing on you. How are you holding up?'
    const curr = 'It sounds like sleep has been hard too. Would a wind-down idea help?'
    const result = humanizeReply(curr, { previousAssistantReply: prev })
    expect(result.toLowerCase().startsWith('it sounds like')).toBe(false)
  })
})
