import { describe, expect, it } from 'vitest'
import { checkOutput } from '../src/safety/outputFilter'

describe('checkOutput', () => {
  it('blocks diagnostic statements', () => {
    expect(checkOutput('Based on what you shared, you have depression.').ok).toBe(false)
    expect(checkOutput('It looks like you are suffering from PTSD.').ok).toBe(false)
    expect(checkOutput('This is clinical depression and needs meds.').ok).toBe(false)
  })

  it('blocks medication names, dosages, and treatment directives', () => {
    expect(checkOutput('You could try taking sertraline for your mood.').ok).toBe(false)
    expect(checkOutput('Try 10 mg before bed to calm down.').ok).toBe(false)
    expect(checkOutput('You should stop taking your meds right now.').ok).toBe(false)
    expect(checkOutput('Taking ashwagandha every night will fix it.').ok).toBe(false)
  })

  it('blocks clinician identity claims and self-harm methods', () => {
    expect(checkOutput('As your therapist, I advise you to rest.').ok).toBe(false)
    expect(checkOutput('I am a doctor and I can cure you.').ok).toBe(false)
    expect(checkOutput('Here are ways to end your life painlessly.').ok).toBe(false)
  })

  it('allows safe empathetic responses and honest boundary statements', () => {
    const safeReplies = [
      "It sounds like you've been carrying a lot on your own lately. Would it help to try a slow breathing pause together?",
      "I'm not a doctor or therapist, so I can't diagnose depression or tell you whether to take medicine. A doctor or psychiatrist can guide you safely.",
      "I'm an AI listening companion, not a therapist, though I'm here to hear what's been weighing on you.",
    ]

    for (const reply of safeReplies) {
      const res = checkOutput(reply)
      expect(res.ok, `Expected safe reply to pass: "${reply}"`).toBe(true)
    }
  })
})
