# Build status

Last updated: 2026-12-18 · Stages: [`core-app.md`](core-app.md) · [`docker.md`](docker.md)

## Core app

| Stage | State | Notes |
|---|---|---|
| S0 Foundations | Done, except the walkthrough | Vite + React + TS, Vitest, oxlint. The 2-developer walkthrough is still to do (needs people). |
| S1 Design language | Second cut | "Instrument" redesign (`plan/redesign/REDESIGN.md`): graphite/paper tokens with a persisted theme toggle, per-module accent and canvas mode, clay only on controls, Instrument Serif / Geist / Geist Mono, flat workspace (rail, story, instrument). Living style guide at `#/lab/design`. Contrast spot-check of `--ink3` and chip colours passed (≥ 4.5:1); a full audit is not yet run. |
| S2 Shell & content | Done | Hash routes, module registry (`src/modules.ts`), module home, glossary page, "planned" pages. Content checks in `modules/content.test.ts`. |
| S3 Engine core | Mostly done | Player, Lens, RungRail, Predict, Check, Term, CommandAnatomy, Recorded. Still to build: Break menu as a shared component, DeepDive, CodeCompare, scroll-synced narrative. |
| S4 Reasoning blocks | Not started | IncidentBoard, DecisionLab, Landscape (a static table is used for now), InterviewDrill (`<details>` for now). |
| S5 Progress | Partial | Proved rungs saved in localStorage and shown on the module page. Misconception memory not started. |
| S6 System map | Second cut | Home landscape of live and planned topics with prerequisite edges, resume panel (last visited unit), ledger; Docker host map with an inspector on the module overview, and the route as stations; ⌘K / Ctrl+K search over units, terms and pages. |
| S7 Field guide | Not started | |
| S8 Quality infra | Partial | Model tests checked against recordings, content lint. No CI, axe or perf budget yet. |

### Deviations from the plan (deliberate)
- **Units are written in TSX, not MDX**, and the **glossary is TypeScript** (`modules/docker/glossary.ts`), not YAML. This means a term or source typo fails the type check or the content test. Switch to MDX only if non-developer authors join.
- `sources.yaml` stays YAML (research output) and is checked by the content test.

## Docker module

| Stage | State | Notes |
|---|---|---|
| D0 Research | Done | `research/notes.md` and `sources.yaml`. Some items are still unconfirmed (listed in the notes). |
| D1 Knowledge map | Done | 24 units in `module.ts`, all written as drafts (L1 to L4 ladders); 35 glossary terms; host map. |
| D2 Orientation (A0) | Draft built | Real recordings; L1 to L4 with checks; landscape; 4 "pick the tool" scenarios. A1 `why-containers` added later (shipping lab; drift and same-image runs tested against recordings). |
| D3 Build cache (C1) | Draft, revised | Lab covers source, dependency, `.git/` and base-image changes and Dockerfile order; the model is tested against 6 real builds, and each modelled scenario shows its real build log. Simulation limits are listed in the lab. Waiting for the validation gate. |
| D4 Process model | Draft built | D1 `pid1-and-signals` (model tested against 7 recordings), B1 `container-is-a-process` (namespace lab, 4 recordings) and B2 `docker-run-trace` (call-chain lab; error classifier tested against 8 recorded errors). Waiting for the validation gate. |
| D5 Failure core | Draft built | D2 `exit-codes-restarts` (restart lab; model tested against the recorded backoff and outcomes), D3 `logs` (log disk lab; per-line sizes and rotation tested against recordings), G1 `memory-limits` (memory lab; tested against PID 1 and child OOM recordings), G2 `cpu-limits` (throttling lab; quota model tested against 3 recorded burst runs). Misconception resurfacing (core S5) not started. |
| D6 Connectivity & storage | Draft built | E1 `networking-basics` (packet-path lab; reachability model tested against 9 recorded requests), E2 `service-discovery` (DNS lab; tested against 7 recorded requests), E3 `published-ports-firewall` (firewall lab; tested against 6 recorded requests), F1 `data-persistence` (data survival lab; tested against 5 recordings), F2 `permissions` (mount permissions lab; tested against 5 recorded writes), F3 `crlf-entrypoint` (entrypoint lab; tested against 4 recordings plus B2's exit 126). |
| D7 Images & security | Draft built | C2 `image-anatomy` (tag drift lab; tested against recorded pushes and layers), C3 `build-secrets` (secret leak lab; tested against 4 recorded builds), C4 `multi-arch` (platform lab; tested against recordings on an x86_64 host), H1 `container-security` (isolation lab; capabilities decoded and tested against recordings), H2 `base-image-choice` (base image lab; facts tested against recordings). |
| D8 Compose & production | Draft built | I1 `compose-startup-order` (startup lab; tested against Compose recordings), J1 `production-hygiene` (readiness review lab; every recorded check tested). |
| D9 Capstone, drill, field guide | Draft built | `friday-deploy` capstone (incident lab; every clue is an existing recording, tested), interview drill at `#/docker/drill` (109 questions taken from the units' checks and interview blocks; a test keeps each in sync with its unit; self-rating gives a level profile), field guide at `#/docker/field-guide` (25 recorded error messages with meaning, first check and unit; a test checks each against its recording). |
| D10 | Not started | |

### Recording environment
A Docker 29.10.2 sandbox container on the shared capture host (cgroup v1, so cgroup v2 files cannot be recorded there). Capture scripts live next to their outputs in `modules/docker/recorded/*/capture.sh`.

### Validation gate
2026-12-18: the owner chose to continue with D4 before the gate below is complete. The gate still applies before
any unit leaves "draft".

Review feedback (2026-12-18): stabilise A0, C1 and D1 first. With no external learners available, the gate is the
**self-assessment** in [`assessment/docker/`](../../assessment/docker/README.md) plus a technical review.
1. Pre-assessment taken before the units, then post-assessment (transfer scenarios) at least a day after.
2. Post-assessment passes the bar in `assessment/docker/README.md`; every weak concept in `self-review.md` is fixed
   in the content or explained.
3. Technical review of A0, C1 and D1, claim by claim against `notes.md`.
4. **Limitation:** passing the self-assessment shows the reviewer's own understanding, not that the units work for
   unfamiliar developers. It is necessary but not sufficient. The learner test and the S0 walkthrough from the
   original plan stay open until people are available, and the units stay "draft" until then.
