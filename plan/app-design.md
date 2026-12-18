# DevCore — Overall App Design Plan

Status: draft v1 · Owner: platform · Last updated: 2026-12-18
Source brief: [`../project-info.txt`](../project-info.txt)
Topic plans: [`topics/`](topics/) — Docker is the benchmark module.

---

## 1. Goal

An interactive engineering platform that takes a developer from "I use this tool" to
"I can explain how it works, debug it in production, make design trade-offs, and hold
my own in a senior interview about it".

Measured by **depth of understanding**, not topic count. A learner who finishes a unit
should be able to:

1. **Predict** the behaviour of the system in a case they have not seen.
2. **Explain** the mechanism, from first principles, in their own words.
3. **Diagnose** a realistic failure from symptoms and clues.
4. **Decide** between alternatives and defend the trade-off.
5. **Answer** interview questions including the follow-ups.

## 2. Principles (non-negotiable)

| Principle | Meaning in practice |
|---|---|
| Problem first | Every unit opens on a real symptom/situation, never a definition. |
| Mechanism over features | Teach the model that generates behaviour; features follow from it. |
| Production reality | Failure modes, numbers, defaults that bite, incidents. |
| Verified, never invented | Every claim sourced. Outputs are recorded from a real run where practical; otherwise quoted from official docs or clearly labelled Simulated/Illustrative. Never made up. |
| Simulated is labelled | Sims say they are sims; recorded runs say what was run, where, which version. |
| Shared experience, not shared template | Same interaction grammar and controls everywhere; each unit picks its own shape. |
| Basic → senior in every topic | Every unit is a ladder from L1 Basics to L4 Senior (§3.3); newcomers start at the bottom, seniors jump to their rung. |
| Zero-to-senior, no unexplained jargon | Someone who has never used the tool can follow: every term is explained where it first appears, every module explains its use cases and alternatives. Depth is added on top of that, never instead of it. |

## 3. Learning model

### 3.1 The unit: a *Mechanism*

One mental model, taught through one or more problems. Examples: "image layers & build
cache", "PID 1 and signals", "Kubernetes Service routing", "MongoDB index selection",
"attention & KV cache". Not sized by time — sized by *one coherent model*.

### 3.2 Interaction grammar (the common learning experience)

Every unit is composed from the same verbs:

```
Situation → Predict → Manipulate → Observe → Explain → Break it → Decide → Prove it
```

- **Predict** — learner commits to an answer before seeing the result (creates the gap that makes the explanation stick).
- **Manipulate / Observe** — explorable sim or recorded trace.
- **Break it** — edge cases and failure modes; "what happens if…".
- **Decide** — trade-off with constraints.
- **Prove it** — transfer check on a *new* case (prediction or diagnosis), not recall.

### 3.3 Basic → senior ladder inside every unit

**Rule: every topic, module and unit goes from basics to senior level.** There are no separate
"beginner" and "advanced" courses: the same unit is a ladder, so a newcomer starts at the bottom
and a senior can jump to the rung they need.

| Rung | The learner can… | Content |
|---|---|---|
| **L1 Basics** | say what it is, why it exists, and use it in the simplest case | Plain-language problem, terms defined, first working example, alternatives |
| **L2 Practitioner** | use it correctly day to day and fix the common errors | Real workflows, defaults, the frequent mistakes and their error messages |
| **L3 Production** | run it reliably at scale and debug real incidents | Failure modes, scale/cost/ops, troubleshooting tables, incident lab |
| **L4 Senior** | explain the internals, make and defend design trade-offs, pass a senior interview | Kernel/runtime/source internals, decision labs, interview Qs with follow-ups |

- Each unit's frontmatter declares what it covers on each rung; the quality bar requires all four (§8).
- The rungs map to the instrument lenses: L1–L2 ≈ *Surface*, L3 ≈ *Production*, L4 ≈ *Under the hood*.
- Progress is tracked per rung, so "Docker: L2 everywhere, L4 in build cache" is visible.
- Troubleshooting appears on L2 (common errors) and L3 (incidents); interview questions are graded by rung.

### 3.4 Content formats (blocks)

Formats are the reusable vocabulary of the content engine. A unit is MDX that composes them.

| Format | Purpose | Example |
|---|---|---|
| `Situation` | The hook: symptom, real output, stakes | `docker build` reinstalls every dependency after a one-line change |
| `Predict` | Commit-before-reveal question (choice, ordering, numeric, free text with rubric) | "Which steps rebuild?" |
| `Explorable` | Change inputs → model recomputes frames → view renders | Reorder Dockerfile, watch cache invalidate |
| `Trace` | Step / scrub through an execution | `docker run` through dockerd → containerd → runc |
| `Recorded` | Real captured output / run (terminal, logs, metrics, training curves) | `docker inspect` showing `OOMKilled: true` |
| `Incident` | Investigation: clues to open, hypotheses, actions, consequences | "Container restarts every 40 s" |
| `Decision` | Constraints → options → consequences | Alpine vs slim vs distroless |
| `CodeCompare` | Two versions side by side with the behavioural diff | exec-form vs shell-form `CMD` |
| `DeepDive` | Collapsible "under the hood" section | overlayfs copy-up |
| `InterviewDrill` | Q → learner draft → model answer → follow-ups | "Walk me through `docker run`" |
| `Term` | Inline term: first use is explained in place; later uses show a hover/tap card | "image", "layer", "registry" |
| `Landscape` | The tool vs its alternatives: what each is, when to pick it, when not to | Docker vs Podman vs VMs vs Nix |
| `Sources` | Rendered from `sources.yaml` | per unit |

New domains add formats; they do not fork the engine (see §6.3).

### 3.5 Terms, orientation and alternatives (for newcomers)

The platform must work for someone who has **never touched the tool**, without slowing down
someone who has.

**Module orientation unit (every module starts here, ~first unit in the journey graph):**
1. *The job* — what problem the tool solves, in plain language, with a concrete before/after.
2. *Use cases* — where it is used in real systems (and where it is commonly misused).
3. *Core vocabulary* — the 8–15 terms you need, each tied to a picture of how they relate (e.g. Dockerfile → image → container → registry).
4. *Landscape & alternatives* — competing and adjacent tools, what each optimizes for, when to choose which, when you need none of them.
5. *How it fits* — where it sits relative to other modules (Docker ↔ Kubernetes ↔ CI).

**Term system (`glossary.yaml` per module, shared schema):**

```yaml
- id: docker.image
  term: Image
  short: A read-only, layered filesystem snapshot plus config that a container is started from.
  explain: |          # 2–5 sentences, plain language, no undefined terms
  analogy: optional   # only if it does not mislead; state where it breaks
  why_exists: ...     # the problem this concept solves
  not_to_confuse: [docker.container]
  alternatives: [...] # other tools' equivalent concept, if any (e.g. VM disk image, OCI image)
  unit: docker.image-anatomy   # where it is taught in depth
  sources: [oci-image-spec]
```

- First use of a term in a unit is rendered with its explanation inline; later uses show a card on hover/tap/focus.
- Cards link to the unit that teaches the term in depth and to equivalent terms in other modules.
- Each feature taught also answers: *what is it for, what did people do before it, what are the alternatives, when not to use it*.
- A searchable module glossary page is generated from `glossary.yaml`.

**Content lint:** fails a unit that uses a registered term before it is defined or linked, or a
technical term that is not in any glossary (allow-list for general words).

## 4. Information architecture

```
Home (explore map)
└── Track            e.g. Infrastructure, Backend, Data, Languages, AI
    └── Module       e.g. Docker
        ├── Journey map   (graph of units with prerequisites)
        ├── Unit          (Mechanism / Incident lab / Decision lab)
        │   ├── Learn     (L1 → L4 ladder)
        │   ├── Troubleshoot
        │   └── Interview
        ├── Incident labs (module-level, mixed causes)
        └── Interview drill (module-level, randomized)
```

- **Journey = graph, not list.** Nodes are units; edges are prerequisites and "curiosity
  links" ("what happens to the data when the container is deleted?" → Storage unit).
- **Cross-module edges** are first-class: `docker.namespaces → kubernetes.pod`,
  `python.gil → fastapi.concurrency`, `python.generators → ai.data-pipelines`.
- **Tracks** let the catalogue grow into ML / GenAI / AI engineering without changing navigation.

Planned tracks:

| Track | Modules |
|---|---|
| Languages | Python |
| Backend | Flask, FastAPI |
| Infrastructure | Docker (benchmark), Kubernetes, Git & GitHub |
| Data | MongoDB, Elasticsearch |
| AI (future) | ML foundations, Deep learning, GenAI/LLMs, AI engineering (RAG, evals, agents, serving) |

## 5. Design system

Claymorphism for **chrome and controls**; flat, high-contrast surfaces for **content
canvases** (code, terminals, diagrams, charts). Clay everywhere hurts legibility and contrast.

| Layer | Treatment |
|---|---|
| App chrome, nav, panels | Soft clay surfaces, layered depth |
| Controls (stepper, scrubber, sliders, toggles, choice chips) | Tactile clay: raised → pressed states, spring feedback |
| Visualization canvas | Flat, quiet background, strong semantic colours |
| Code / terminal | Dark, flat, high contrast, monospace, never clay |
| Feedback | Micro-motion on correct/incorrect, unlock transitions |

Tokens: colour (primary, secondary, surface levels, semantic: ok/warn/fail/info/simulated/recorded),
radius scale, shadow pairs (raised/inset), spacing, type scale, motion (durations, easings,
`prefers-reduced-motion` fallbacks). Light + dark themes from day one (tokens only).

Accessibility: WCAG AA contrast on all text, every sim operable by keyboard, every animation
has a stepped (non-animated) equivalent and a text description of the current frame.

Motion rule: **an animation must encode a state change the learner needs to see.** No ambient motion.

## 6. Architecture

### 6.1 Stack (keep it boring)

- Vite + React + TypeScript, static build, deploy anywhere (Vercel/Netlify).
- MDX for unit content; YAML frontmatter + `sources.yaml` per module.
- SVG + CSS transitions for most visuals; one animation lib (Motion) only if needed.
- Shiki at build time for code highlighting.
- Progress in `localStorage` (v1). Backend only when accounts are needed.
- Real execution later and per-domain: Pyodide for Python; everything else uses **recorded runs**.

### 6.2 Folder structure

```
src/
  shell/        layout, routing, nav, journey map, progress store
  engine/       Player (frames: play/step/scrub/reset), format blocks, format registry
  design/       tokens, clay primitives
modules/
  <module>/
    module.ts         id, track, title, units graph, cross-module edges
    units/*.mdx       content
    sims/<name>/      model.ts (pure)  view.tsx (render one frame)  model.test.ts
    recorded/         captured outputs + capture scripts + env manifest
    sources.yaml
    glossary.yaml     terms (§3.5)
plan/
scripts/              capture runner, link checker, content lint
```

### 6.3 The engine core: frames

```ts
// every Explorable/Trace is: pure model -> frames -> view
type Model<I, F> = (input: I) => F[]
type View<F>    = (props: { frame: F; index: number }) => JSX.Element
```

- One `Player` gives every sim identical controls and keyboard shortcuts.
- Models are pure → unit-testable → correctness of the *simulation* is enforced in CI.
- `Recorded` reuses the same Player: a captured run is just a frame list from reality.
  This is what makes AI topics fit: a training run, an attention map or an eval sweep is a
  recorded frame sequence produced offline (Python/Jupyter) and replayed in the browser.

### 6.4 Format registry (extensibility)

Modules register extra formats without touching the engine:

```ts
// modules/ai-genai/module.ts
export default defineModule({ id: 'genai', track: 'ai', formats: { TokenStream, AttentionMap } })
```

Expected future formats: `ChartExplorable` (curves/histograms with parameters), `EmbeddingSpace`
(2D projection), `TokenStream`, `NotebookRun` (recorded notebook cells), `CostLatencyCalc`,
`EvalTable`. Generic ones graduate into `engine/` once two modules use them.

### 6.5 Unit schema (frontmatter)

```yaml
id: docker.build-cache
module: docker
kind: mechanism            # mechanism | incident-lab | decision-lab | drill
title: Why does every build reinstall everything?
prereqs: [docker.container-is-a-process]
links: [docker.multi-stage, kubernetes.image-pull]
versions: { docker-engine: "<pinned>", buildkit: "<pinned>" }
sources: [docker-docs-build-cache, oci-image-spec]
ladder:                    # §3.3 — all four required
  L1: what a layer is; why builds are cached
  L2: order a Dockerfile for cache hits; .dockerignore
  L3: CI cache strategies; image size budgets; stale-cache bugs
  L4: cache keys, overlay2 copy-up/whiteouts, BuildKit DAG; interview set
terms_introduced: [docker.layer, docker.build-cache, docker.build-context]
terms_used: [docker.image, docker.dockerfile]   # must be introduced in a prereq or linked
status: draft              # draft | technically-reviewed | verified | benchmark
verified_on: null
```

### 6.6 Progress model

Progress records *demonstrated* understanding, not page views:
- unit states per ladder rung: `seen → explored → proved` (passed that rung's check),
- incidents solved (and how many clues were needed),
- interview questions self-rated after comparing with the model answer.

Home shows the journey map coloured by these states plus "next best unit" (unmet prereq
or open curiosity link). No leaderboards, no streaks.

## 7. Content pipeline & verification

Per module (from the brief, made concrete):

1. **Research** → `sources.yaml` (title, URL, type: official/spec/source/book/blog/community, section, version, accessed date).
2. **Knowledge map** → unit graph in `module.ts` + the topic plan.
3. **Glossary + orientation** → `glossary.yaml` and the module's orientation unit (use cases, vocabulary, landscape).
4. **Unit script** → MDX draft: situation, predict questions, mechanism, failure modes, decision, transfer check, interview Qs.
5. **Capture** → `scripts/capture` runs every shown command in a pinned environment; output files are what the UI shows. Nothing typed by hand.
6. **Technical review** → claim-by-claim check against sources; version notes; deprecated features flagged.
7. **Sim build** → pure model + tests asserting the model matches recorded reality where both exist.
8. **Learner test** → 3–5 developers of differing seniority, **including at least one who has never used the tool**; measure prediction/diagnosis before vs after; collect where they got lost and which terms confused them.
9. **Maintain** → re-run captures on version bumps; content lint flags units older than N months or with stale versions.

Claim provenance shown in UI: **Official** · **Spec/Source** · **Recorded run** · **Simulated** · **Illustrative**.

## 8. Quality bar (benchmark checklist)

A unit ships only if:

- [ ] Opens on a real situation; the learner can't fix it with what they knew before.
- [ ] Covers all four ladder rungs (L1 Basics → L4 Senior), each with its own check.
- [ ] A reader new to the tool can follow it: every term defined at first use or linked; glossary lint passes.
- [ ] Each feature taught states what it is for, what came before it, alternatives, and when not to use it.
- [ ] At least one Predict before the explanation.
- [ ] The mechanism is manipulable (Explorable/Trace), not just drawn.
- [ ] Covers ≥3 real failure modes with symptom → clue → cause → fix.
- [ ] Has an Under-the-hood layer that goes to kernel/runtime/source level where relevant.
- [ ] Has a Decision with explicit trade-offs and "when not to use".
- [ ] Transfer check uses a case not shown in the unit.
- [ ] Interview section: ≥5 questions, senior-grade answers, follow-ups.
- [ ] Every claim sourced; every output recorded; versions pinned.
- [ ] Keyboard-operable, reduced-motion safe, AA contrast, works on mobile (sims may simplify).
- [ ] Learner test shows improvement; confusion points addressed.

## 9. Roadmap

Detailed stages: [`stages/core-app.md`](stages/core-app.md) and [`stages/docker.md`](stages/docker.md).

| Phase | Scope | Exit |
|---|---|---|
| 0 Research | Docker sources, knowledge map, benchmark unit script, capture env | Script + sources reviewed |
| 1 Foundations | Tokens, clay primitives, shell, Player, Situation/Predict/Explorable/Recorded/DeepDive/Term/Landscape/Sources, glossary lint | Benchmark units buildable |
| 2 Benchmark | `docker.orientation` (newcomer bar) + `docker.build-cache` (depth bar) end to end + learner test | Passes §8; checklist frozen |
| 3 Docker slice | Remaining Docker units (see topic plan); Incident + Decision + Interview formats | All Docker units pass §8 |
| 4 Second module | Git (stresses graph viz) or Python (stresses real execution) | Added with zero shell changes |
| 5 Platform | Home explore map, cross-module links, content lint, capture CI | — |
| 6+ | Kubernetes, data modules, Backend, then AI track | — |

## 10. Open decisions

- Second module after Docker: **Git** (graph sims, broad audience) vs **Python** (Pyodide execution, base for AI track).
- Hosting/accounts: stay local-only until multi-device progress is actually requested.
- Interview answers: free-text self-assessment (v1) vs LLM-graded (later, opt-in, clearly labelled).
- Brand name / visual identity.
