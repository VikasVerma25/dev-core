# DevCore

An interactive learning platform that teaches developers how their tools really work. Each topic starts from a real
engineering problem. You predict what will happen, play with a simulation of the mechanism, break it, fix it, and
go from the basics to senior-level and interview depth.

The first module is **Docker**. It is the quality benchmark for every module that follows.

## Run it

```bash
npm install
npm run dev      # dev server with live reload
npm test         # model tests (checked against real recordings) and content checks
npm run build    # type-check and production build
npm run lint     # oxlint
```

Use a current Node.js LTS release (developed on Node 24).

## How a unit works

Every unit is a **bench**, a full-height workspace of three columns that scroll independently: the unit rail (the part's
units and the four levels), the narrative, and a live instrument (simulation, diagram or recorded terminal). Below 1100 px
the rail becomes a strip and the instrument sticks to the top.

- **Basic → senior ladder.** Every unit runs L1 Basics → L2 Practitioner → L3 Production → L4 Senior. Each level ends
  with a check, and progress is saved per level.
- **Lenses.** Every instrument has three views: *Surface* (what the user sees), *Production* (cost and failure at
  scale) and *Under the hood* (internals).
- **Predict first.** Some instruments stay locked until you commit an answer.
- **Truthful output.** Command output is either **Recorded** from a real run, with the version and date shown, or
  clearly labelled **Simulated** or **Illustrative**. Nothing is made up.
- **No unexplained jargon.** Every technical term links to a glossary entry that says what it is, why it exists and
  what it is often confused with.

## Project layout

```
assessment/docker/    self-assessment: pre/post tests, answer keys, self-review checklist
plan/                 product and technical plans
  app-design.md       platform design and quality bar
  topics/             one plan per technology
  stages/             staged build plan, plus STATUS.md (what is done and what is open)
src/
  shell/              routes, home, module page, glossary page, design lab (#/lab/design)
  engine/             shared building blocks: Player, Lens, RungRail, Predict, Check, Term,
                      CommandAnatomy, Recorded, progress store
  modules.ts          module registry (adding a technology = one entry)
modules/
  content.test.ts     content lint: sources, prerequisites, glossary links, L1–L4 coverage
  docker/
    module.ts         unit graph (written and planned units)
    glossary.ts       Docker terms
    HostMap.tsx       module home map
    units/            unit pages
    sims/<name>/      model.ts (pure, tested) and its view
    recorded/<unit>/  real outputs, with the capture.sh that produced them
    research/         notes.md (verified claims) and sources.yaml
```

## Status

See [`plan/stages/STATUS.md`](plan/stages/STATUS.md). In short: the platform foundation is in place, and three Docker
units are in draft (*What Docker is for*, *Build cache*, *The 10-second shutdown*). They are being validated with
the self-assessment in [`assessment/docker/`](assessment/docker/README.md) and a technical review before more units are
written.

## Contributing content

Read [`plan/app-design.md`](plan/app-design.md) §8 (quality bar) and [`CLAUDE.md`](CLAUDE.md) (working rules)
first. A unit is ready only when all four levels have checks, every claim is sourced, and every output shown is
either recorded or labelled.
