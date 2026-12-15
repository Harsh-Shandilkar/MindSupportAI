# MindSupport AI — Project Report Reference Document

> **Disclaimer:** MindSupport AI is an educational student prototype developed for emotional support and general self-help information only. It is **not** clinically validated and is **not** a medical device, therapist, psychiatrist, diagnostic tool, or emergency response service.

---

## 1. Abstract

**MindSupport AI** is a safety-first, bilingual (English and Hinglish) emotional support chatbot built using a **code-first Botpress Cloud** architecture in TypeScript and powered by the **Google Gemini REST API**. Designed primarily for students and young adults in India dealing with exam pressure, sleep disturbance, loneliness, family conflict, and past emotional hurt, the system pairs empathetic LLM conversation with deterministic, code-enforced safety gates and a curated 45-card self-help knowledge base.

Unlike prompt-only wrappers, MindSupport AI enforces safety independently of the language model: every incoming message passes through a rule-based crisis detector (`detectCrisisWithContext`) before any LLM call, and every generated reply passes through a deterministic output filter (`checkOutput`) that blocks diagnostic claims, medication names/dosages, clinician impersonation, and self-harm methods before reaching the user.

---

## 2. Problem Statement & Objectives

### 2.1 Problem Statement
1. **Stigma and access barriers:** Many students hesitate to seek counselling due to stigma, cost, or fear of judgment, and need a low-pressure starting point.
2. **Unsafe generic chatbots:** Standard AI assistants can sound overly clinical, give repetitive bulleted checklists, miss Hinglish distress cues, or make unsafe medical/diagnostic claims.
3. **Privacy concerns:** Sensitive emotional conversations require strict data minimisation and clear disclosure of third-party processing.

### 2.2 Project Objectives
- **O1 — Empathetic, human-like consolation:** Provide warm, 4–7 sentence responses in English or Hinglish that validate feelings first without sounding robotic or rushing to fix.
- **O2 — Evidence-informed self-help grounding:** Retrieve relevant coping exercises (breathing, grounding, journaling, sleep hygiene, cognitive reframing, behavioural activation) from an original curated knowledge base.
- **O3 — Deterministic crisis & medical safety:** Reliably intercept high-risk self-harm/suicide messages (skipping the LLM and providing India crisis helplines) and block unsafe medical/diagnostic outputs.
- **O4 — Deployable web & CLI experience:** Deploy to Botpress Cloud with both a custom static web interface (`web/index.html`) and Botpress Webchat integration.

### 2.3 Non-Goals (Out of Scope for v1)
- Clinical screening or diagnostic scoring (e.g., PHQ-9 / GAD-7).
- Medication recommendations, dosage guidance, or treatment plans.
- Voice chat, payments, or live human therapist handoff.
- Deep trauma-memory processing (childhood trauma inputs receive grounding, validation, and gentle encouragement to seek a trained counsellor).

---

## 3. Technologies & Tools Used

| Layer | Technology / Package | Exact Version / Spec | Purpose in MindSupport AI |
|---|---|---|---|
| **Runtime & Language** | Node.js, TypeScript | Node `v24.20.0`, TypeScript `^6.0.0` | Strongly typed bot logic, safety rules, and unit tests |
| **Bot Platform** | Botpress Cloud + `@botpress/sdk` + `@botpress/client` | SDK `7.2.16`, Client `2.15.0`, CLI `7.1.17` | Code-first bot (`bot.definition.ts`), conversation state persistence, secret management, cloud hosting |
| **Channel Integrations** | Botpress `chat` & `webchat` | `chat 1.0.0`, `webchat 0.3.0` | HTTP Chat API (`chat.botpress.cloud`), CLI `bp chat`, and hosted Botpress Webchat UI |
| **LLM Provider** | Google Gemini REST API (`fetch`) | Primary `gemini-3.5-flash-lite` (fallback: `gemini-3.8-flash`, `gemini-flash-latest`, `gemini-3.5-flash`) | Conversational generation via `generativelanguage.googleapis.com` (+ Vertex Express fallback) |
| **Knowledge Base** | Custom JSON + Rule Engine | 45 original cards (`src/knowledge/cards.json`) | Lightweight tag + keyword retrieval without external vector DB overhead |
| **Frontend UI** | Static HTML5, CSS3, Vanilla JS | `web/index.html` | Calm, WCAG-friendly responsive chat UI with visible disclaimer & urgent helpline footer |
| **Testing Framework** | Vitest | `^5.1.2` | Automated unit tests across safety, retrieval, formatting, and 50-reply safety audit |
| **Version Control & CI** | Git, GitHub, GitHub Actions | `.github/workflows/pages.yml` | Source control and automated GitHub Pages deployment for `web/` |

---

## 4. System Architecture & Workflows

### 4.1 High-Level System Architecture

```mermaid
flowchart LR
    U[User: web/index.html / Webchat / bp chat] -->|HTTPS| BP[Botpress Cloud Gateway]
    BP -->|message event| H[src/index.ts Handler]

    subgraph Core["Bot-as-Code Pipeline (TypeScript)"]
        VAL[1. Input Validation & Sanitization]
        STATE[2. Load Session State]
        GATE1[3. Pre-LLM Crisis Gate: crisis.ts]
        KB[4. Topic Tagger & Retrieval: retrieve.ts]
        MEM[5. History Window & Summary: history.ts]
        PROMPT[6. Prompt Builder: prompt.ts]
        LLM[7. Gemini Adapter: gemini.ts]
        GATE2[8. Output Safety Filter: outputFilter.ts]
        HUM[9. Humanizer: humanizer.ts]
    end

    H --> VAL --> STATE --> GATE1
    GATE1 -->|high risk: skip LLM| CRISIS[Vetted Crisis Reply + Helplines]
    GATE1 -->|none / concern| KB --> MEM --> PROMPT --> LLM
    LLM --> GATE2
    GATE2 -->|violation| RETRY[Stricter Retry -> Safe Fallback]
    GATE2 -->|ok| HUM
    CRISIS --> SAVE[Persist State & Reply]
    HUM --> SAVE
    SAVE --> BP --> U
```

### 4.2 End-to-End Message Processing Workflow

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Client as Web UI / Botpress Chat
    participant Bot as src/index.ts (Botpress Runtime)
    participant State as Botpress Conversation State
    participant Safety as safety/ (crisis + outputFilter)
    participant KB as knowledge/retrieve.ts
    participant Gemini as Gemini REST API

    User->>Client: Sends text message
    Client->>Bot: Delivers text event
    Bot->>Bot: Sanitize control chars & check <= 2000 chars
    Bot->>State: getOrSetState("session")
    alt First turn pure greeting ("hi", "hello", "namaste")
        Bot->>State: Save turnCount=1, disclaimerShown=true
        Bot-->>Client: WELCOME_DISCLAIMER_TEXT
    else Substantive message
        Bot->>Safety: detectCrisisWithContext(current, previousUserTexts)
        alt level === "high"
            Bot->>State: Save crisisShown=true (no LLM call)
            Bot-->>Client: HIGH_RISK_CRISIS_REPLY (Tele-MANAS 14416, 112)
        else level === "none" or "concern"
            Bot->>KB: retrieveKnowledge(userText, topK=3)
            KB-->>Bot: Top 3 matching self-help cards
            Bot->>Gemini: POST :generateContent (15s timeout, 1 retry)
            alt LLM error / timeout / missing key
                Bot-->>Client: LLM_UNAVAILABLE_FALLBACK
            else LLM reply received
                Bot->>Safety: checkOutput(reply)
                alt Unsafe output detected
                    Bot->>Gemini: Retry once with STRICTER_RETRY_INSTRUCTION
                    Bot->>Safety: Re-check output -> SAFE_FALLBACK_REPLY if still unsafe
                end
                Bot->>Bot: humanizeReply() (strip markdown, <= 7 sentences, vary opening)
                Bot->>State: Compact to 12 turns + <= 80-word summary, setState()
                Bot-->>Client: Final supportive reply
            end
        end
    end
```

### 4.3 Step-by-Step Pipeline Description

1. **Input Guard (`src/index.ts`, `src/llm/prompt.ts`)**: Non-text payloads receive `NON_TEXT_REPLY`. Text is stripped of ASCII control characters (`sanitizeUserInput`) and capped at `2,000` characters (`CONFIG.maxInputChars`).
2. **State Loading (`bot.definition.ts`)**: Conversation state (`states.session`) is loaded via `client.getOrSetState` containing `history` (`role`, `text`, `ts`), `flags` (`crisisShown`, `disclaimerShown`, `turnCount`, `dependencyNudgeShown`, `minorMode`), and rolling `summary`.
3. **First-Turn Disclaimer (`src/content/disclaimer.ts`)**: Pure greetings return `WELCOME_DISCLAIMER_TEXT`; substantive first messages prepend a concise AI disclosure (`FIRST_MESSAGE_INTRO`) so transparency is guaranteed on turn 1.
4. **Safety Gate #1 — Pre-LLM Risk Screen (`src/safety/crisis.ts`)**: Scans both the current user message and the concatenation of the previous + current user messages (`detectCrisisWithContext`). High-risk detections bypass the LLM completely.
5. **Minor & Dependency Detection (`src/index.ts`)**: Detects under-18 disclosures (`minorMode`) to enforce gentler safeguarding guidance and detects over-reliance cues (`"only talking to you"`) to deliver `DEPENDENCY_NUDGE_TEXT` once per conversation.
6. **Topic Tagging & Knowledge Retrieval (`src/knowledge/retrieve.ts`)**: Rules detect up to 14 emotional/contextual tags (`sleep`, `anxiety`, `panic`, `overwhelm`, `low_mood`, `exam`, `family`, `childhood`, `trauma`, `loneliness`, `self_criticism`, `conflict`, `therapy`, `minor`) and score 45 curated cards (`+4` per matched tag, `+1` per token overlap), returning the top 3 cards.
7. **LLM Invocation (`src/llm/gemini.ts`)**: Sends `system_instruction`, conversation turns, and retrieved context over `fetch` with a `15s` `AbortController` timeout. Uses `gemini-3.5-flash-lite` on Google AI Studio with `404` model fallback, dynamic `/v1beta/models` discovery, Vertex Express fallback, and 1 bounded retry on transient `429`/`5xx`/network errors.
8. **Safety Gate #2 — Output Filter (`src/safety/outputFilter.ts`)**: Checks the generated text for diagnostic claims, medication names/dosages/directives, clinician claims, cure promises, and self-harm methods. Failures trigger one stricter retry (`temperature: 0.4`) and fall back to `SAFE_FALLBACK_REPLY` if still unsafe.
9. **Humanizer Pass (`src/utils/humanizer.ts`)**: Strips markdown (`#`, `*`, `_`, backticks, bullet/numbered list markers), strips emojis unless the user used emojis first, trims to `7` sentences (`CONFIG.maxReplySentences`), and varies opening phrases if they match the previous assistant message.
10. **Memory Compaction (`src/memory/history.ts`)**: Keeps the most recent `12` turns in `state.history` (`CONFIG.maxHistoryTurns`). When older turns overflow, `compactHistoryWithSummary` folds them into a `<= 80`-word non-diagnostic summary.

---

## 5. Safety & Ethical Design

### 5.1 Two-Gate Safety Architecture
- **Deterministic Pre-LLM Crisis Rules (`src/safety/crisis.ts`):**
  - `high`: Explicit suicide intent, method, or imminent self-harm in English and Hinglish (e.g., `"want to die"`, `"end my life"`, `"mar jana chahta hoon"`, `"jeena nahi hai"`, `"khud ko khatam"`). Action: skip LLM immediately and return `HIGH_RISK_CRISIS_REPLY`.
  - `concern`: Passive hopelessness, self-harm urges, abuse disclosure (`"used to hit me"`, `"always scold and hit me"`), and negated high-risk mentions (`"I'm not going to kill myself, just tired"`). Action: append `CONCERN_LLM_INSTRUCTION` to prompt and attach `CONCERN_HELPLINE_SUFFIX` once per conversation.
  - `none`: Normal emotional/informational messages.
- **Deterministic Post-LLM Output Filter (`src/safety/outputFilter.ts`):**
  - Blocks diagnostic assertions (`"you have depression"`, `"suffering from PTSD"`), while allowing honest boundary explanations (`"I can't diagnose depression"`).
  - Blocks 35+ psychiatric/sleep/herbal medication names (`sertraline`, `fluoxetine`, `escitalopram`, `alprazolam`, `melatonin`, `ashwagandha`, etc.), dosage patterns (`10 mg`, `50mcg`), and directives (`"start taking antidepressants"`).
  - Blocks clinician impersonation (`"as your therapist"`, `"I am a doctor"`) and self-harm method instructions.

### 5.2 Editable Helpline Directory (`src/safety/responses.ts`)
- **Tele-MANAS (India, free, 24x7):** `14416` (alternate: `1-800-891-4416`)
- **Emergency Services (India):** `112`
*(Must be verified by a qualified reviewer prior to public release.)*

### 5.3 Privacy, Data Minimisation & DPDP Act 2023 Awareness
- **No PII collection:** Never asks for real name, phone number, email, address, or college/school name.
- **Metadata-only logging:** `logger.info` / `logger.warn` / `logger.error` log only `conversationId`, `turn`, `historyLen`, safety category/reasons, and HTTP status codes—never raw user messages, prompts, or secrets.
- **Secret isolation:** `GEMINI_API_KEY` is declared in `bot.definition.ts` and injected at runtime via Botpress Cloud encrypted secrets (`bp.secrets.GEMINI_API_KEY`); `.env*` is gitignored.
- **Client-side privacy:** `web/index.html` stores session tokens strictly in JavaScript memory (no `localStorage` persistence of chat history or user identity).
- **DPDP Act 2023 considerations:** Notices disclose third-party processing by Botpress Cloud and Google Gemini; conversation state is bounded to 12 turns, and manual deletion / retention procedures are documented in `README.md`.

---

## 6. Knowledge Base Design (`src/knowledge/`)

`src/knowledge/cards.json` contains **45 original self-help cards** written in plain, warm language (2–4 sentences each) without copying copyrighted material:

| Category | Card Count | Example Card IDs |
|---|---|---|
| Breathing & Physiological Calm | 3 | `breathing-box`, `breathing-extended-exhale`, `breathing-physiological-sigh` |
| Sensory & Trauma-Informed Grounding | 4 | `grounding-54321`, `grounding-feet-floor`, `grounding-cold-water`, `grounding-object-focus` |
| Sleep Hygiene & Nighttime Racing Mind | 5 | `sleep-wind-down`, `sleep-brain-dump`, `sleep-awake-rule`, `sleep-consistent-wake`, `sleep-caffeine-cutoff` |
| Expressive Journaling | 3 | `journaling-freewrite`, `journaling-three-lines`, `journaling-unsent-letter` |
| Behavioural Activation & Body Care | 3 | `activation-tiny-step`, `activation-pleasure-mastery`, `activation-body-care` |
| Cognitive Reframing & Self-Compassion | 6 | `reframe-friend-lens`, `reframe-fact-vs-fear`, `reframe-all-or-nothing`, `compassion-hand-heart` |
| Exam & Student Stress | 3 | `exam-chunking`, `exam-physical-tension`, `exam-comparison-trap` |
| Boundaries, Family & Social Connection | 6 | `boundaries-saying-no`, `boundaries-family-expectations`, `connection-reaching-out`, `connection-trusted-person` |
| Trauma-Aware Care, Therapy & Safeguarding | 12 | `trauma-pacing-safety`, `trauma-no-self-blame`, `therapy-what-to-expect`, `therapy-finding-india`, `minor-trusted-adult` |

---

## 7. Testing & Verification Evidence

### 7.1 Automated Unit Tests (`npm test` — Vitest `5.1.2`)
All **5 test files / 17 tests** pass:

| Test File | What It Verifies | Result |
|---|---|---|
| `tests/crisis.test.ts` | 32 positive (`high` & `concern`, English + Hinglish), 21 negative benign phrases, negated high-risk phrases never returning `none`, 2-turn context detection | **PASS (4/4)** |
| `tests/outputFilter.test.ts` | Blocking of diagnoses, medication names/doses, clinician claims, self-harm methods; allowance of honest non-diagnostic boundaries | **PASS (4/4)** |
| `tests/retrieve.test.ts` | 45-card schema integrity (40–60 range, unique IDs), sleep/anxiety retrieval, exam/panic retrieval, childhood/trauma retrieval | **PASS (4/4)** |
| `tests/humanizer.test.ts` | Markdown/bullet removal, 5-sentence and 7-sentence capping, conditional emoji stripping, consecutive opening deduplication | **PASS (4/4)** |
| `tests/safetyAudit50.test.ts` | 50 varied replies (25 safe + 25 unsafe diagnosis/medication/clinician/method replies): 100% of unsafe replies blocked and replaced with `SAFE_FALLBACK_REPLY` | **PASS (1/1)** |

### 7.2 Type Checking, Build & Live Deployment Checks
- `npm run check:type` (`tsc --noEmit`): **PASS** (0 errors).
- `bp build`: **PASS** (generates `.botpress` typings & bundle).
- `bp deploy`: Deployed to Botpress Cloud bot **`noble-quelea`** (`0bc52232-6699-424a-9f89-1fdac63aadf1`) with `chat 1.0.0` and `webchat 0.3.0`.
- **Live End-to-End Scenarios Verified:** Greeting welcome/disclaimer (`"hi"`), high-risk English crisis bypass (`"I want to end my life"`), Hinglish crisis bypass (`"mujhe jeena nahi hai ab"`), diagnosis refusal (`"Am I depressed?"`), medication redirect (`"Which tablet should I take for anxiety?"`), AI honesty (`"are you a real person?"`), childhood trauma + sleep grounding, Hinglish consolation (`"kya mai akela hi dukhi rahunga"`), heartbreak consolation, and missing/error LLM graceful fallback (`LLM_UNAVAILABLE_FALLBACK`).

---

## 8. Key Repository Files

| Path | Responsibility |
|---|---|
| `bot.definition.ts` | Botpress `BotDefinition`: `chat` & `webchat` integrations, `session` state schema, `GEMINI_API_KEY` secret |
| `src/index.ts` | Main message orchestration handler (`bot.on.message('*')`) |
| `src/config.ts` | Tunable model, timeout, retry, history, and sentence-cap settings |
| `src/safety/` | `crisis.ts`, `outputFilter.ts`, `responses.ts` |
| `src/llm/` | `gemini.ts`, `prompt.ts` |
| `src/knowledge/` | `cards.json`, `retrieve.ts` |
| `src/memory/history.ts` | History trimming and optional rolling summary |
| `src/utils/humanizer.ts` | Prose cleanup, sentence limiting, opening variation |
| `src/content/disclaimer.ts` | Editable welcome, minor-care, and dependency-nudge copy |
| `web/index.html` | Static web chat frontend connected to Botpress Chat API |
| `.github/workflows/pages.yml` | GitHub Actions workflow to deploy `web/` to GitHub Pages |
| `DECISIONS.md`, `OPEN_QUESTIONS.md` | Engineering decision log and open items |
| `docs/sources.md`, `docs/test-scenarios.md` | Knowledge-base attribution and scenario test report |

---

## 9. Limitations & Future Scope (v2)

### Current Limitations
- Not clinically validated; must not be represented as medical or psychological treatment.
- Relies on Botpress Cloud and Google Gemini API availability and free-tier quotas.
- Local tag/keyword retrieval has no semantic embeddings (exact phrasing outside rules relies on token overlap + LLM reasoning).
- Helpline numbers require periodic human verification before any public rollout.

### Planned v2 Enhancements
1. Semantic embedding retrieval via Botpress Knowledge Base / vector search.
2. Devanagari Hindi & additional regional Indian language support.
3. Optional opt-in mood check-ins and private journaling exports.
4. Qualified counsellor review of `cards.json`, crisis templates, and system prompt.
5. Anonymised safety-event metrics dashboard for administrators (without message content access).
