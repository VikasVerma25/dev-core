<div align="center">

# DevCore

**Learn how the tools really work.**
Start from a real engineering problem, play with the mechanism, break it, fix it, and climb from the basics to senior-level and interview depth.

[**Open the live app →**](https://dev-core-skills.vercel.app)

![DevCore home: the technology landscape](docs/img/home.png)

</div>

## What it is

DevCore is an interactive learning platform for developers. Each topic opens with a real situation (for Docker, the
story of *Tally*, a small Python API), never a definition. You **predict** what will happen, run a **simulation** of the
mechanism, and compare it with **recorded** output from a real run.

| | |
|---|---|
| **Basic → senior** | Every unit has four levels (L1 Basics, L2 Practitioner, L3 Production, L4 Senior), each with its own check. Progress is saved per level. |
| **Three lenses** | Every instrument can be read as *Surface* (what you see), *Production* (cost and failure at scale) or *Under the hood* (internals). |
| **Predict first** | Some labs stay locked until you commit an answer. |
| **Truthful output** | Command output is **Recorded** from a real run (version and date shown), or labelled **Simulated** or **Illustrative**. Nothing is made up. |
| **No unexplained jargon** | Every technical term links to a glossary entry: what it is, why it exists, what it is often confused with. |
| **Built for interviews** | A drill with self-rating and a field guide of real error messages sit beside the units. |

## Topics

| Topic | State | Theme |
|---|---|---|
| **Docker** | Live, 24 units | The Dock (shipping containers) |
| Kubernetes, Git & GitHub, Python, Flask / FastAPI, AI track, MongoDB, Elasticsearch | Planned | One theme each |

Docker is the quality benchmark for every module that follows. Each new topic brings its own accent colour, motif and
canvas on the shared "Instrument" design system, so topics feel related but not identical.

## Docker at a glance

![Docker overview with the whale and container pile](docs/img/docker.png)

- **24 units** across 10 parts: orientation, the process model, images and builds, failure and restarts, networking, storage, limits, security, Compose and production, and a capstone incident.
- **23 simulations**, each a pure, tested model checked against real recordings (build cache, PID 1 and signals, OOM kills, CPU throttling, DNS, firewalls, mount permissions and more).
- **36 glossary terms**, **109 interview drill questions** and a **field guide of 25 recorded error messages**.
- Recorded on Docker 29.10.2.

![A unit: story on the left, live lab on the right](docs/img/unit.png)

Every unit is a **bench**: a rail with the part's units and the four levels, the narrative, and a live instrument. Below
1100 px the rail becomes a strip and the instrument sticks to the top.

## Run it locally

```bash
npm install
npm run dev      # dev server with live reload
npm test         # model tests (checked against real recordings) and content checks
npm run build    # type-check and production build
npm run lint     # oxlint
```

Use a current Node.js LTS release (developed on Node 24). The app is a static React + TypeScript + Vite site, deployed
on Vercel.

## Project layout

```
src/
  shell/            routes, home landscape, module page, glossary, design lab (#/lab/design)
  engine/           shared blocks: Player, Lens, RungRail, Predict, Check, Term, Recorded, progress store
  modules.ts        module registry (adding a technology is one entry)
modules/
  content.test.ts   content lint: sources, prerequisites, glossary links, L1-L4 coverage
  docker/
    module.ts       unit graph and theme
    glossary.ts     Docker terms
    DockHero.tsx    overview art (whale and containers); dock.css holds the theme's motion
    units/          unit pages (TSX)
    sims/<name>/    model.ts (pure, tested) and its view
    recorded/<unit>/  real outputs, with the capture.sh that produced them
    research/       notes.md (verified claims) and sources.yaml
assessment/docker/  self-assessment: pre/post tests, answer keys, self-review checklist
plan/               product and technical plans, redesign brief, STATUS.md
docs/img/           screenshots used in this README
```

## Status

See [`plan/stages/STATUS.md`](plan/stages/STATUS.md) for the full picture. In short:

- The platform foundation, the Instrument design system and all 24 Docker units are built, still as **drafts**.
- Units stay drafts until they pass the validation gate: the self-assessment in [`assessment/docker/`](assessment/docker/README.md), a technical review against `research/notes.md`, and a test with real learners (not yet possible).
- Not yet built: CI, an automated accessibility audit, and shared Break and DeepDive components.

## Contributing

Read [`CLAUDE.md`](CLAUDE.md) (working rules) and [`plan/app-design.md`](plan/app-design.md) §8 (quality bar) first. A
unit is ready only when all four levels have checks, every claim is sourced, and every output shown is either recorded
or labelled. Work on a feature branch; `main` is updated through reviewed pull requests.
