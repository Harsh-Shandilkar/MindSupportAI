# Architectural & SDK Decisions

This document tracks differences between the initial PRD assumptions and the verified Botpress SDK / CLI / Google Gemini documentation (per Rule 1: docs win).

| Date | Area | PRD Expectation | Verified Reality / Decision |
|---|---|---|---|
| 2026-12-15 | Botpress SDK bot entry (`src/index.ts`) | `new Bot({})` imported from `@botpress/sdk` | `@botpress/cli@7.1.17` + `@botpress/sdk@7.2.16` `bp init --template empty` generates `import * as bp from '.botpress'` and `new bp.Bot({ actions: {} })`. Using `bp.Bot` provides full generated typings for integrations, states, and secrets. |
| 2026-12-15 | Botpress `bp init` directory | `bp init` inside repo | `bp init --name "mindsupport-ai"` creates a `mindsupport-ai/` subfolder; files were moved to the repository root `MindSupportAI/` to match the §2.1 layout. |
