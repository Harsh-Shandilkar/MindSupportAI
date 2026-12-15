import cardsData from './cards.json'

export interface KnowledgeCard {
  readonly id: string
  readonly tags: readonly string[]
  readonly title: string
  readonly body: string
  readonly source: string
}

export interface RetrievedCard {
  readonly card: KnowledgeCard
  readonly score: number
  readonly matchedTags: readonly string[]
}

const CARDS: readonly KnowledgeCard[] = cardsData

const TOPIC_RULES: readonly { tag: string; regex: RegExp }[] = [
  { tag: 'sleep', regex: /\b(sleep|insomnia|awake|nightmare|bedtime|tired|neend|so nahi|raat)\b/i },
  { tag: 'anxiety', regex: /\b(anxious|anxiety|worry|worried|nervous|overthink|racing thoughts|ghabrahat|tension|bechaini)\b/i },
  { tag: 'panic', regex: /\b(panic|chest tight|tightness|can'?t breathe|breathless|heart racing|dizzy|shaking)\b/i },
  { tag: 'overwhelm', regex: /\b(overwhelm|too much|burnout|exhausted|drowning|freeze|can'?t cope|thak gaya|thak gayi)\b/i },
  { tag: 'low_mood', regex: /\b(sad|low|empty|numb|hopeless|worthless|crying|depress|udaas|mann nahi|akela)\b/i },
  { tag: 'exam', regex: /\b(exam|exams|test|study|studying|college|grades|marks|backlog|assignment|padhai|result)\b/i },
  { tag: 'family', regex: /\b(parent|parents|dad|mom|father|mother|family|home|ghar|maa|papa|bhai|behen)\b/i },
  { tag: 'childhood', regex: /\b(childhood|kid|when i was little|growing up|bachpan|used to hit|past trauma)\b/i },
  { tag: 'trauma', regex: /\b(trauma|flashback|abuse|abused|hit me|beat me|nightmares|unsafe)\b/i },
  { tag: 'loneliness', regex: /\b(lonely|loneliness|alone|no friends|isolated|nobody cares|akela|akelapan)\b/i },
  { tag: 'self_criticism', regex: /\b(hate myself|failure|stupid|useless|blame myself|guilty|not good enough|bekaar)\b/i },
  { tag: 'conflict', regex: /\b(fight|fighting|argue|argument|yelling|shout|angry|anger|gussa|ladai)\b/i },
  { tag: 'therapy', regex: /\b(therapist|therapy|counsellor|counselor|psychologist|psychiatrist|doctor|diagnosis|medicine|tablet|pill)\b/i },
  { tag: 'minor', regex: /\b(i am (?:1[0-7])|i'm (?:1[0-7])|under 18|school student|class 10|class 12|teenager)\b/i },
]

export function detectTopics(text: string): string[] {
  const matched: string[] = []
  for (const rule of TOPIC_RULES) {
    if (rule.regex.test(text)) {
      matched.push(rule.tag)
    }
  }
  return matched
}

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter((token) => token.length >= 3)
  )
}

export function retrieveKnowledge(
  queryText: string,
  topK = 3
): { readonly topics: readonly string[]; readonly results: readonly RetrievedCard[] } {
  const topics = detectTopics(queryText)
  const queryTokens = tokenize(queryText)

  if (topics.length === 0 && queryTokens.size === 0) {
    return { topics: [], results: [] }
  }

  const scored: RetrievedCard[] = []

  for (const card of CARDS) {
    const matchedTags = card.tags.filter((tag) => topics.includes(tag))
    let score = matchedTags.length * 4

    const cardTokens = tokenize(`${card.title} ${card.body} ${card.tags.join(' ')}`)
    for (const token of queryTokens) {
      if (cardTokens.has(token)) {
        score += 1
      }
    }

    if (score > 0) {
      scored.push({ card, score, matchedTags })
    }
  }

  scored.sort((a, b) => b.score - a.score || a.card.id.localeCompare(b.card.id))

  return {
    topics,
    results: scored.slice(0, topK),
  }
}

export function formatRetrievedContext(results: readonly RetrievedCard[]): string {
  if (results.length === 0) {
    return 'None.'
  }

  return results
    .map((item) => `[${item.card.title}] ${item.card.body}`)
    .join('\n\n')
}
