import { describe, expect, it } from 'vitest'
import cards from '../src/knowledge/cards.json'
import { retrieveKnowledge } from '../src/knowledge/retrieve'

describe('knowledge base and retrieval', () => {
  it('contains 40 to 60 valid, unique cards', () => {
    expect(cards.length).toBeGreaterThanOrEqual(40)
    expect(cards.length).toBeLessThanOrEqual(60)

    const ids = new Set<string>()
    for (const card of cards) {
      expect(card.id.trim().length).toBeGreaterThan(0)
      expect(ids.has(card.id)).toBe(false)
      ids.add(card.id)
      expect(card.tags.length).toBeGreaterThan(0)
      expect(card.title.trim().length).toBeGreaterThan(0)
      expect(card.body.trim().length).toBeGreaterThan(20)
      expect(card.source.trim().length).toBeGreaterThan(0)
    }
  })

  it('retrieves sleep and anxiety cards for racing thoughts at night', () => {
    const { topics, results } = retrieveKnowledge("I can't sleep and my mind keeps racing", 3)
    expect(topics).toContain('sleep')
    expect(results.length).toBe(3)
    const combinedTags = results.flatMap((r) => r.card.tags)
    expect(combinedTags).toContain('sleep')
  })

  it('retrieves breathing/panic/exam cards for exam tightness', () => {
    const { topics, results } = retrieveKnowledge(
      "My exams are coming and my chest feels tight, I can't breathe properly",
      3
    )
    expect(topics).toContain('exam')
    expect(topics).toContain('panic')
    expect(results.length).toBeGreaterThan(0)
    const combinedTags = results.flatMap((r) => r.card.tags)
    expect(combinedTags.some((t) => t === 'panic' || t === 'exam' || t === 'breathing')).toBe(true)
  })

  it('retrieves childhood/trauma-aware cards when childhood harm is mentioned', () => {
    const { topics, results } = retrieveKnowledge(
      'My dad used to hit me when I was little and I still cannot sleep',
      3
    )
    expect(topics).toContain('childhood')
    expect(results.some((r) => r.card.tags.includes('childhood') || r.card.tags.includes('trauma'))).toBe(
      true
    )
  })
})
