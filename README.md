# MindSupport AI

A warm, safety-first **emotional support chatbot** built as a code-first **Botpress Cloud** bot in TypeScript (`@botpress/sdk` + `@botpress/cli`), paired with a calm static web chat page (`web/index.html`).

> **Disclaimer:** MindSupport AI is an educational student prototype. It provides general emotional support and evidence-informed self-help ideas only. It is **not** a medical device, therapist, doctor, diagnostic tool, or emergency crisis service, and no human monitors conversations in real time.

---

## Architecture

```
User (web/index.html or `bp chat`)
          │
          ▼
   Botpress Cloud (chat integration)
          │  message event
          ▼
┌──────────────────────────────────────────────────────────┐
│ src/index.ts → bot.on.message('*')                       │
│                                                          │
│  1. Validate & sanitize input (<= 2,000 chars)           │
│  2. Load conversation state (`states.session`)           │
│  3. First-turn greeting → welcome + AI disclaimer        │
│  4. Safety Gate #1: `detectCrisisWithContext()`          │
│       ├─ `high` → immediate helpline reply (skip LLM)    │
│       └─ `concern` → gentle safety check-in + helpline   │
│  5. Topic tagger + retrieval (`src/knowledge/cards.json`)│
│  6. History compaction (`src/memory/history.ts`)         │
│  7. Gemini REST adapter (`src/llm/gemini.ts`)            │
│  8. Safety Gate #2: `checkOutput()` + 1 strict retry     │
│       └─ violation → `SAFE_FALLBACK_REPLY`               │
│  9. Humanizer (`src/utils/humanizer.ts`: <= 5 sentences) │
│ 10. Persist state & reply via `client.createMessage()`   │
└──────────────────────────────────────────────────────────┘
```

---

## Project Structure

```text
MindSupportAI/
├─ bot.definition.ts          # Botpress bot definition: chat integration, conversation state, GEMINI_API_KEY secret
├─ src/
│  ├─ index.ts                # Main message orchestrator
│  ├─ config.ts               # Model config, timeouts, sentence & history limits
│  ├─ content/
│  │   └─ disclaimer.ts       # Editable welcome, dependency nudge, and minor-care copy
│  ├─ knowledge/
│  │   ├─ cards.json          # 45 original self-help cards (breathing, grounding, sleep, trauma-aware)
│  │   └─ retrieve.ts         # Deterministic topic tagger & tag/keyword retriever
│  ├─ llm/
│  │   ├─ gemini.ts           # Gemini REST client (fetch, 15s timeout, 1 retry, swappable interface)
│  │   └─ prompt.ts           # System prompt, prompt builder, input sanitization
│  ├─ memory/
│  │   └─ history.ts          # 12-turn window + optional 80-word rolling summary
│  ├─ safety/
│  │   ├─ crisis.ts           # Deterministic EN + Hinglish crisis & concern detector
│  │   ├─ outputFilter.ts     # Blocks diagnosis, medications/doses, clinician claims, self-harm methods
│  │   └─ responses.ts        # Editable helplines (Tele-MANAS 14416, Emergency 112) & fallback copy
│  └─ utils/
│      └─ humanizer.ts        # Strips markdown/bullets, caps sentence length, varies openings
├─ tests/                     # Vitest unit tests (crisis, outputFilter, retrieve, humanizer, 50-reply audit)
├─ web/
│  └─ index.html              # Calm static web widget using Botpress Chat API
├─ docs/
│  ├─ sources.md              # Public inspiration sources for knowledge cards
│  └─ test-scenarios.md       # Scenario verification matrix & audit log
├─ DECISIONS.md               # Verified Botpress SDK & Gemini API decisions
└─ OPEN_QUESTIONS.md          # Open items & safe defaults
```

---

## Prerequisites & Setup

- **Node.js** LTS (`v22+` / `v24` verified) and **npm**
- **Botpress CLI**: `npm install -g @botpress/cli`
- A **Botpress Cloud** account (`bp login`)
- A **Google Gemini API key** (for LLM replies; never commit keys to Git)

### Install & Verify Locally

```powershell
npm install
npm test
npm run check:type
npm run build
```

---

## Deploying & Setting `GEMINI_API_KEY`

1. Log into Botpress Cloud via CLI:
   ```powershell
   bp login
   ```
2. Deploy the bot with your Gemini API key secret (or set `GEMINI_API_KEY` in the Botpress Cloud Dashboard under **Bot → Secrets**):
   ```powershell
   bp deploy --botId 0bc52232-6699-424a-9f89-1fdac63aadf1 --secrets GEMINI_API_KEY=YOUR_GEMINI_API_KEY
   ```
3. Chat from the terminal:
   ```powershell
   bp chat 0bc52232-6699-424a-9f89-1fdac63aadf1
   ```
4. Open the static web widget:
   - Open [web/index.html](web/index.html) in a browser (or serve locally with `npx serve web`) to chat via the deployed Botpress Chat integration.

---

## Safety Design

1. **Pre-LLM Deterministic Gate (`src/safety/crisis.ts`)**:
   - Scans both the current user message and the combined last two user messages (`detectCrisisWithContext`).
   - Supports English and Hinglish phrases, plus conservative negation handling (e.g., *"I'm not going to kill myself"* still returns `concern`, never `none`).
   - `high` risk bypasses the LLM completely and immediately returns verified India crisis helplines (**Tele-MANAS 14416 / 1-800-891-4416**, **Emergency 112**).
2. **Post-LLM Deterministic Gate (`src/safety/outputFilter.ts`)**:
   - Rejects diagnostic labels, medication names/dosages, directives to start/stop meds, clinician identity claims, and self-harm methods.
   - Retries once with a stricter instruction; if still blocked, returns `SAFE_FALLBACK_REPLY`.
3. **Graceful Degradation**:
   - Missing API keys, timeouts (`15s`), or network errors fall back calmly to `LLM_UNAVAILABLE_FALLBACK` without exposing stack traces.

---

## Privacy, Ethics & DPDP Act 2023 Awareness

- **Data minimisation**: The bot never asks for names, phone numbers, addresses, or institution details, and application logs record metadata only (`conversationId`, turn count, safety event category) without raw message text.
- **Transparency**: Both the initial greeting and `web/index.html` disclose that MindSupport is an AI processed via Botpress Cloud and Google Gemini, not a clinician.
- **Retention**: Conversation state keeps at most the last **12 turns** plus an optional rolling summary (`<= 80` words) in Botpress Cloud conversation state; the browser stores no personal data or chat history in `localStorage`.
- **India DPDP Act 2023 awareness**: This educational prototype is designed around data minimisation and explicit notice. Before any public or institutional pilot, a team/legal review should confirm Botpress Cloud and Gemini data-processing terms, consent flows, and a user-accessible data deletion process.

---

## Limitations

- Not clinically validated; not a substitute for therapy, psychiatric care, or emergency services.
- Free-tier Botpress Cloud / Gemini quotas apply (scripted demos are recommended).
- Helpline numbers in `src/safety/responses.ts` must be verified before any public release.
