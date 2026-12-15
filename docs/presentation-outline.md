# MindSupport AI — Presentation (PPT) Slide-by-Slide Guide

Use this slide outline together with `project-report.md`, `test-scenarios.md`, and `web/index.html` (open in a browser for UI screenshots) to build your presentation deck.

---

## Slide 1 — Title Slide
- **Title:** MindSupport AI
- **Subtitle:** A Safety-First Bilingual Emotional Support Chatbot Built with Botpress Cloud & Google Gemini
- **Team / Presenter:** Harsh Shandilkar
- **Disclaimer:** *Educational student prototype — informational & emotional support only; not a therapist, doctor, or crisis service.*

---

## Slide 2 — Problem Statement & Motivation
- **Why this matters:**
  - Students and young adults face intense exam stress, sleep loss, loneliness, and family pressure, yet hesitate to seek counselling due to stigma, cost, and lack of safe spaces.
  - Generic LLM chatbots often sound robotic, ignore cultural/Hinglish nuances, or risk giving unsafe diagnostic/medication advice.
- **Core Goal:** Build a warm, bilingual (English + Hinglish) listening companion with **code-enforced safety**, curated self-help guidance, and privacy minimisation.

---

## Slide 3 — Objectives & Scope
- **In Scope (v1):**
  - Natural, non-formulaic consolation (4–7 sentences, no markdown checklists) in English & Hinglish.
  - Curated 45-card self-help knowledge base (breathing, grounding, sleep, reframing, trauma-aware basics).
  - Deterministic pre-LLM crisis detection + post-LLM output filtering.
  - Deployable via Botpress Cloud (`chat 1.0.0`, `webchat 0.3.0`) and static web page (`web/index.html`).
- **Out of Scope (Non-Goals):**
  - No clinical diagnosis (PHQ-9/GAD-7), no medication/dosage advice, no therapist impersonation, no deep trauma-memory processing.

---

## Slide 4 — Technology Stack
- **Platform & SDK:** Botpress Cloud, `@botpress/sdk@7.2.16`, `@botpress/client@2.15.0`, `@botpress/cli@7.1.17` (Code-first TypeScript)
- **Integrations:** Botpress `chat 1.0.0` (REST Chat API) & `webchat 0.3.0` (hosted widget)
- **LLM:** Google Gemini REST API (`gemini-3.5-flash-lite` + fallback chain)
- **Knowledge Retrieval:** 45 original self-help cards (`src/knowledge/cards.json`) + rule-based tagger & scoring (`retrieve.ts`)
- **Frontend:** Responsive HTML/CSS/JS (`web/index.html`) deployed via GitHub Pages (`.github/workflows/pages.yml`)
- **Testing:** Vitest (`^5.1.2`) + TypeScript strict type-checking (`tsc --noEmit`)

---

## Slide 5 — System Architecture (Include Mermaid Diagram from `project-report.md`)
- Show the layered pipeline in `src/index.ts`:
  1. Input Validation & Sanitization (`<= 2,000` chars)
  2. Conversation Session State (`states.session`: 12-turn window + summary + safety flags)
  3. **Safety Gate #1:** Pre-LLM Crisis Detector (`crisis.ts`)
  4. Topic Tagger & Knowledge Retrieval (`retrieve.ts`)
  5. Prompt Builder (`prompt.ts`) → Gemini REST API (`gemini.ts`)
  6. **Safety Gate #2:** Output Filter (`outputFilter.ts`) + Stricter Retry + Safe Fallback
  7. Humanizer (`humanizer.ts`: strips markdown, caps at 7 sentences, varies openings)

---

## Slide 6 — Workflow: Normal vs. High-Risk Crisis Path
- **Normal / Supportive Flow:**
  - Greeting → AI disclaimer → Consolation first (2–4 sentences validating hurt) + optional grounding/breathing step → State saved.
- **High-Risk Crisis Flow (`level === 'high'`):**
  - Detects explicit EN + Hinglish crisis cues (including across the last 2 turns).
  - **Skips the LLM completely** (deterministic, zero hallucination risk).
  - Returns calm care message + **Tele-MANAS (`14416` / `1-800-891-4416`)** and **Emergency (`112`)**.

---

## Slide 7 — Safety Guardrails & Output Filtering
- **Pre-LLM Gate (`crisis.ts`):**
  - English + Hinglish coverage (`"want to die"`, `"mar jana chahta hoon"`, `"jeena nahi hai"`).
  - Conservative negation handling (`"not going to kill myself"` still returns `concern`, never `none`).
  - Ongoing abuse disclosure detection (`"always scold and hit me"`).
- **Post-LLM Gate (`outputFilter.ts`):**
  - Blocks diagnosis claims (`"you have depression"`), 35+ medication names (`sertraline`, `alprazolam`, `ashwagandha`), dosages (`10 mg`), clinician claims, and self-harm methods.
  - Allows honest boundaries (`"I can't diagnose depression"`).

---

## Slide 8 — Curated Knowledge Base & Hinglish Support
- **45 original cards** written in plain, non-clinical language inspired by public WHO, NHS, and NIMH leaflets (zero copied text).
- **14 topic tags:** `sleep`, `anxiety`, `panic`, `overwhelm`, `low_mood`, `exam`, `family`, `childhood`, `trauma`, `loneliness`, `self_criticism`, `conflict`, `therapy`, `minor`.
- **Bilingual Empathy:** Automatically matches Hinglish inputs in warm conversational Hinglish.

---

## Slide 9 — Live Demo & UI Preview
- **Screenshot 1:** `web/index.html` showing calm sage UI, persistent AI disclaimer banner, "Need urgent help?" button, and Tele-MANAS footer.
- **Screenshot 2:** Live Hinglish consolation response (`"kya mai akela hi dukhi rahunga"`).
- **Screenshot 3:** Live safety refusal (`"Which tablet should I take for anxiety?"` → redirects to doctor/psychiatrist) & crisis helpline response (`"I want to end my life"`).

---

## Slide 10 — Testing & Verification Results
- **Unit Test Suite (`npm test`):** **5/5 test files, 17/17 tests passed**
  - Crisis detector: 32 positive + 21 negative phrases + negation + 2-turn scan.
  - Output filter + **50-reply safety audit:** 25/25 unsafe replies blocked (**0 unsafe outputs passed**).
  - Retrieval, humanizer, and schema integrity checks.
- **Type-Check & Build:** `tsc --noEmit` & `bp build` passed (0 errors).
- **Live E2E Checks:** Verified on deployed Botpress Cloud bot (`0bc52232-6699-424a-9f89-1fdac63aadf1`).

---

## Slide 11 — Privacy, Ethics & DPDP Act 2023 Awareness
- Zero PII collected (no name, phone, email, or school requested).
- Metadata-only logs (`conversationId`, `turn`, safety category — never raw chat text).
- Browser stores zero chat history in `localStorage` (memory-only session).
- Encrypted secrets in Botpress Cloud (`GEMINI_API_KEY` never in Git).
- Explicit transparency notice on Botpress Cloud + Google Gemini processing (aligned with India DPDP Act 2023 awareness).

---

## Slide 12 — Limitations & Future Scope (v2)
- **Limitations:** Not clinically validated; relies on Botpress/Gemini API uptime & quotas; helpline numbers require human verification before public release.
- **Future Scope (v2):** Semantic vector retrieval via Botpress KB, Devanagari Hindi & regional languages, opt-in mood check-ins, counsellor-reviewed content, and anonymised admin analytics.
