# Stages — Core App (platform + engine)

Status: draft v1 · Pairs with: [`docker.md`](docker.md) · Design: [`../app-design.md`](../app-design.md)

The core app is built **only as fast as the Docker benchmark needs it**. Every stage names the
Docker stage that pulls it. Nothing is built "for later modules" until Docker proves the need —
but every decision is checked against "would Git, Kubernetes or an AI module fit this unchanged?"

---

## 0. The experience — signature ideas

What makes the platform recognisable; every future module inherits these.

### 0.1 The Bench — narrative drives an instrument
Every unit is a **bench**: a narrative column and a live **instrument** (sim, trace, terminal,
map) that stays in view. Stepping/scrolling the narrative *drives* the instrument to the matching
state; touching the instrument lets the learner go off-script; "back to story" returns it.
On mobile the instrument docks above the text and the narrative becomes a stepper.

```
┌──────────────────────────────┬──────────────────────────────────────────┐
│ Rung rail   Narrative        │  Instrument                              │
│  L1 ●──  ▸ Situation         │  ┌──────────────────────────────────┐    │
│  L2 ○    ▸ Predict 🔒        │  │ live sim / trace / terminal      │    │
│  L3 ○    ▸ Mechanism ◀drives─┼─▶│                                  │    │
│  L4 ○    ▸ Break it          │  └──────────────────────────────────┘    │
│          ▸ Decide            │  Lens: [Surface] [Production] [Under the hood]
│          ▸ Prove it          │  ⏮ ◀ ▶ ⏭  ━━━●━━━  ⟲   ⚡ Break        │
└──────────────────────────────┴──────────────────────────────────────────┘
```

### 0.2 The Rung rail — basic → senior in every unit
Every unit is a ladder **L1 Basics → L2 Practitioner → L3 Production → L4 Senior**
(app-design §3.3). The rail on the left shows the rungs, where the learner is, and which rungs
are proved.
- **Placement probe:** opening a unit offers 2–3 quick predictions; results suggest a starting
  rung ("you already know L1–L2 here — start at Production?"). Always skippable, never gating.
- Each rung ends with its own **check** (predict, diagnose or explain); passing marks the rung proved.
- A newcomer climbs from L1; a senior jumps to L4 and drops down only when a check shows a gap.

### 0.3 Lenses — depth you can *see* on the instrument
Every instrument supports the same three lenses, mapped to the rungs:
- **Surface** (L1–L2) — what the tool's user sees (`docker build` output, the Dockerfile).
- **Production** (L3) — what it costs and how it fails at scale (CI minutes, pull time, disk).
- **Under the hood** (L4) — what the system actually does (layers on disk, cache keys, overlay dirs).

Same control and shortcut (`1` `2` `3`) in every module. Git: commands / team workflow / object
store. Kubernetes: kubectl / cluster ops / controllers. AI: API / cost & latency / model internals.

### 0.4 Predict-lock
Before a reveal, the instrument is frosted and locked. The learner commits a prediction (select,
order, number, short text). The prediction stays **pinned** beside the result: "You said 2 steps
rebuild — 5 did. Here's why." Wrong answers map to named **misconceptions** (0.7), never just "incorrect".

### 0.5 Break it ⚡
Every instrument exposes failure injections relevant to it (change a file, kill a process, lower a
memory limit, drop a network). "What if…" becomes an action, not a paragraph.

### 0.6 Truthful terminal
Replays **recorded** real runs (compressed real timing), annotations pinned to output lines, and a
provenance badge: *Recorded · Docker x.y · linux/amd64 · date*. Simulated output carries a visibly
different badge. The learner never has to wonder what is real.

### 0.7 Misconception memory
Each module keeps a misconception inventory. Predictions and incident choices are tagged with
them. The platform remembers which ones a learner held and **re-surfaces them later in a new
context** ("Earlier you expected X — this looks similar. Predict again."). This is the progress
signal that matters most.

### 0.8 Command anatomy
Any command or config snippet can render as an anatomy: hover/focus each token (`-p 8080:80`,
`--rm`, `FROM … AS build`) for its meaning, term card and the unit that teaches it. Newcomer's
best friend (L1), senior's quick reference (L4).

### 0.9 Incident board
Investigations, not quizzes: a symptom, an **incident clock** (simulated minutes of impact), clues
the learner chooses to open (logs, inspect, events, metrics, config). Actions have consequences
("restart" buys time and destroys evidence). After resolution: **Senior replay** — the order an
experienced engineer investigates in, and why each step comes when it does.

### 0.10 System map as module home
A module's home is an interactive diagram of **the technology's own architecture**; units are
hotspots on it, coloured per rung. Docker: a host x-ray (kernel, dockerd, containerd, images,
containers, bridge, volumes). Git: a commit graph. Kubernetes: a cluster. Same mechanism, own character.

### 0.11 Field guide
Generated per module: searchable by **error message or symptom** ("exec format error",
"exit code 137", "port is already allocated") → cause → fix → unit. Something developers come
back to at work.

### 0.12 Senior margin
Short margin notes in a distinct voice — "In production…", "Interviewers push here…", "This changed
in version x…" — visible at L1–L2 as collapsed hints, so newcomers know depth exists without being buried.

---

## Stages

Each stage: goal · deliverables · done when · pulled by.

### S0 — Foundations & paper prototype
**Goal:** settle the stack and validate the Bench before writing app code.
- Repo: Vite + React + TS, MDX, ESLint/Prettier, Vitest, Playwright (smoke + axe a11y).
- Low-fi prototype (static frames) of the A0 and C1 benches including rung rail + lenses; walk through with 2 devs (one Docker newcomer, one experienced).
- Decide: routing, MDX pipeline, animation approach (CSS/SVG first; a motion library only if a sim needs springs/layout animation).
- **Done when:** both testers can navigate Bench, rail and lenses without being told how.
- **Pulled by:** Docker D0–D1.

### S1 — Design language ("clay chrome, clear canvas")
**Goal:** tactile around the edges, precise in the middle.
- Tokens: colour (primary/secondary, 4 surface elevations, semantic ok/warn/fail/info, **provenance** recorded/simulated/illustrative, **rung** L1–L4), radius, raised/inset shadow pairs, type scale (UI sans + mono), spacing, motion (durations, easings, reduced-motion map). Light + dark.
- Clay primitives: Button, Toggle, Segmented (lenses), Slider, Stepper, Chip, Panel, Dock, Badge, Rail.
- Canvas primitives: flat diagram surface, code block, terminal surface (never clay).
- Motion vocabulary — *state change = motion*: enter/leave, **cascade** (invalidation), **flow** (packet/request), pulse (attention), shake (failure), settle (success).
- **Living style guide** at `/lab/design`.
- **Done when:** AA contrast verified on all text tokens; every control keyboard operable with visible focus; reviewed against "not childish, not generic SaaS".
- **Pulled by:** D2.

### S2 — Shell & content pipeline
**Goal:** content in as files, pages out, with validation.
- Shell: top bar, track/module nav, unit page (Bench), glossary page, sources panel.
- Loader: `modules/*/module.ts` registry; MDX units; frontmatter schema (incl. `ladder` L1–L4, `terms_*`, `sources`, `versions`, `status`) validated at build.
- `glossary.yaml` + `sources.yaml` schemas; unknown term/source id = build error.
- Routes: `/` · `/:module` · `/:module/:unit` · `/:module/:unit#L3` · `/:module/glossary` · `/:module/field-guide`.
- **Done when:** a dummy module with 2 units renders; a broken reference or missing rung fails the build.
- **Pulled by:** D2.

### S3 — Engine core
**Goal:** the shared interaction grammar as components.
- `Player`: frames, play/pause/step/scrub/reset, speed, keyboard (`space`, `←/→`, `Home`), URL-addressable frame (`?f=12`).
- `Lens` contract: instruments declare supported lenses; Player renders the control.
- `RungRail` + rung checks + placement probe.
- Narrative ↔ instrument binding: MDX steps declare `frame`/`state`; scroll/step sync; "back to story".
- `Predict`: choice / order / numeric / short text with self-check rubric; lock + pinned comparison; misconception tags.
- `Term` (first-use inline, card after), `CommandAnatomy`.
- `Recorded` terminal: captured files, timing compression, line annotations, provenance badge.
- `Break` hook: named injections → ⚡ menu.
- `DeepDive`, `CodeCompare`, `SeniorMargin`, `Sources`.
- Accessibility: every instrument emits a text description of its current frame; reduced motion = discrete steps.
- **Done when:** the A0 vocabulary map and the C1 build-cache lab run on these components, with model tests.
- **Pulled by:** D2, D3.

### S4 — Reasoning blocks
**Goal:** the formats that train judgement (mostly L3–L4).
- `IncidentBoard`: symptom, incident clock, clue catalog with time costs, actions with consequences, hypothesis notes, resolution, Senior replay. Incidents are data (YAML/TS), reviewable by non-developers.
- `DecisionLab`: constraints → options → consequence table (values from recorded runs) → "when not to".
- `Landscape`: tool comparison with filters ("I need rootless", "I need a different kernel").
- `InterviewDrill`: question (tagged by rung) → learner draft → model-answer checklist → follow-up chain → self-rating.
- **Done when:** D1 signals unit and one Docker incident run end to end.
- **Pulled by:** D4, D5.

### S5 — Progress & misconception memory
- Local store (`localStorage`, versioned schema + migration): per-unit per-rung state `seen → explored → proved`, prediction history, misconceptions held/resolved, incidents (clues used, clock time), interview self-ratings.
- Resurfacing: opening a unit tagged with a held misconception inserts a re-predict prompt.
- Export/import progress JSON (no accounts in v1).
- **Done when:** a wrong prediction in C1 resurfaces correctly in a later unit, and the rung profile ("L2 everywhere, L4 in build cache") displays.
- **Pulled by:** D5.

### S6 — System map, journey graph, home
- `SystemMap`: SVG architecture + hotspots bound to units, per-rung colouring, logical keyboard order, list fallback.
- Journey graph from `module.ts` (prereqs, curiosity links, cross-module edges shown as "coming later").
- Home: tracks, modules, "continue", "misconceptions to revisit", "next rung to climb". No analytics charts.
- **Done when:** on the Docker map a newcomer finds A0 first and a senior jumps straight to G1 at L4.
- **Pulled by:** D6.

### S7 — Field guide & search
- Build-time index from unit frontmatter (`symptoms:`, `errors:`) and glossary; client-side search.
- **Done when:** pasting "exec format error" lands on C4 with cause and fix.
- **Pulled by:** D9.

### S8 — Quality infrastructure (runs continuously from S2)
- Content lint: undefined terms, missing sources, missing rung, stale `verified_on`, missing troubleshooting/interview sections.
- Recorded-file check: every `Recorded` has `env.json` + capture script.
- Sim model tests in CI; axe on every unit page; per-page JS/LCP budget.
- **Done when:** CI blocks a unit that fails the automatable items of the quality bar.

### S9 — Extraction review & authoring guide
- Separate Docker-specific from generic; promote generic instruments to `engine/`; delete unused options.
- Freeze engine v1 API; write `plan/module-authoring.md` from what actually happened (research, capture, ladder writing, sims, learner tests).
- **Done when:** a second module can be planned from the guide alone.
- **Pulled by:** D10.

---

## Sequencing with Docker

| Docker stage | Needs core |
|---|---|
| D0 Research & capture env | S0 |
| D1 Knowledge map, ladder, story | S0 |
| D2 Orientation (A0) | S1, S2, S3 (partial) |
| D3 Benchmark C1 | S3 complete, S8 started |
| D4 Process model | S4 (Decision, CodeCompare) |
| D5 Failure core | S4 (Incident), S5 |
| D6 Connectivity & data | S6 |
| D7 Images & security | — |
| D8 Compose & production | — |
| D9 Capstone & field guide | S7 |
| D10 Review | S9 |

## Risks

| Risk | Mitigation |
|---|---|
| Engine over-built before content exists | Build only what the next Docker stage pulls; S9 deletes unused options |
| Ladder makes units long | Placement probe + rung jump; each rung is skippable, checks are short |
| Clay hurts legibility | Clay only on chrome/controls; canvases flat; contrast tested in S1 |
| Sims drift from reality | Pure models tested against recorded runs |
| Scroll-sync fragile on mobile | Stepper-first on small screens; scroll sync is an enhancement |
| Heavy animation | SVG/CSS first; per-page JS budget in CI |
