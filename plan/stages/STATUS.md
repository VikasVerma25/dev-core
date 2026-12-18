# Build status

Last updated: 2026-12-18 · Stages: [`core-app.md`](core-app.md) · [`docker.md`](docker.md)

## Core app

| Stage | State | Notes |
|---|---|---|
| S0 Foundations | Done, except the walkthrough | Vite + React + TS, Vitest, oxlint. The 2-developer walkthrough is still to do (needs people). |
| S1 Design language | First cut | Tokens (light/dark, reduced motion), clay controls, flat canvases. Living style guide at `#/lab/design`. Contrast audit not yet run. |
| S2 Shell & content | Done | Hash routes, module registry (`src/modules.ts`), module home, glossary page, "planned" pages. Content checks in `modules/content.test.ts`. |
| S3 Engine core | Mostly done | Player, Lens, RungRail, Predict, Check, Term, CommandAnatomy, Recorded. Still to build: Break menu as a shared component, DeepDive, CodeCompare, scroll-synced narrative. |
| S4 Reasoning blocks | Not started | IncidentBoard, DecisionLab, Landscape (a static table is used for now), InterviewDrill (`<details>` for now). |
| S5 Progress | Partial | Proved rungs saved in localStorage and shown on the module page. Misconception memory not started. |
| S6 System map | First cut | Docker host map on the module home links to units. Home "continue / revisit" not started. |
| S7 Field guide | Not started | |
| S8 Quality infra | Partial | Model tests checked against recordings, content lint. No CI, axe or perf budget yet. |

### Deviations from the plan (deliberate)
- **Units are written in TSX, not MDX**, and the **glossary is TypeScript** (`modules/docker/glossary.ts`), not YAML. This means a term or source typo fails the type check or the content test. Switch to MDX only if non-developer authors join.
- `sources.yaml` stays YAML (research output) and is checked by the content test.

## Docker module

| Stage | State | Notes |
|---|---|---|
| D0 Research | Done | `research/notes.md` and `sources.yaml`. Some items are still unconfirmed (listed in the notes). |
| D1 Knowledge map | Mostly done | 24 units in `module.ts`, 27 glossary terms, host map. Per-unit ladder sheets exist only for written units. |
| D2 Orientation (A0) | Draft built | Real recordings; L1 to L4 with checks; landscape; 4 "pick the tool" scenarios. |
| D3 Build cache (C1) | Draft built | Lab model tested; real recording in the reveal. **Benchmark gate needs people** (see below). |
| D4 Process model | 1 of 3 | D1 `pid1-and-signals` built; its model is tested against 7 real recordings. B1 and B2 not started. |
| D5 onward | Not started | |

### Recording environment
A Docker 29.10.2 sandbox container on the shared capture host (cgroup v1, so cgroup v2 files cannot be recorded there). Capture scripts live next to their outputs in `modules/docker/recorded/*/capture.sh`.

### Gates that need people
1. **D3 benchmark learner test**: 5 developers (2 new to Docker, 2 mid-level, 1 senior). Each uses the placement probe and predicts before and after each rung, thinking aloud.
2. **Expert technical review** of A0, C1 and D1, claim by claim against `notes.md`.
3. **S0 walkthrough**: can 2 developers use the Bench, rail and lenses without help?
