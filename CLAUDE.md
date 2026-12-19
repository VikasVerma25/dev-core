# CLAUDE.md

Guidance for Claude (and other contributors) working in this repo. Read [`README.md`](README.md) for the overview and
[`plan/stages/STATUS.md`](plan/stages/STATUS.md) for what is done and what is open.

## Commands

- `npm run dev`: dev server
- `npm test`: Vitest (sim models checked against recordings, and `modules/content.test.ts`)
- `npm run build`: `tsc -b`, then a Vite build. Run it before calling work done.
- `npm run lint`: oxlint

## Content rules (non-negotiable)

1. **Basic → senior in every unit.** Each unit covers L1 Basics, L2 Practitioner, L3 Production and L4 Senior, and
   each level has its own check. Declare the ladder in the unit's entry in `modules/<module>/module.ts`; the content
   test enforces all four levels.
2. **Explain every term.** A newcomer to the tool must be able to follow. Use `<T id="…">` (glossary-backed) for each
   technical term; add missing terms to `modules/<module>/glossary.ts`. Every module starts with an orientation unit
   (what the tool is for, its vocabulary, alternatives, when not to use it).
3. **Problem first.** Open with a real situation (the Tally story for Docker), never a definition.
4. **Never invent output, numbers or behaviour.** Show command output only if it was recorded from a real run
   (`modules/<module>/recorded/<unit>/`, with its `capture.sh` and env info), or quoted from official docs. Label
   anything else **Simulated** or **Illustrative**.
5. **Source everything.** Claims trace to `modules/<module>/research/sources.yaml` ids and `research/notes.md`.
   Version-sensitive facts state the version. Check `notes.md` before writing; its corrections override older plan text.
6. **Depth includes failure.** Each unit covers real failure modes, troubleshooting and interview questions with
   follow-ups.

## Design (Instrument)

Every topic uses the "Instrument" design system; the spec is [`plan/redesign/REDESIGN.md`](plan/redesign/REDESIGN.md) and
the tokens live in `src/index.css`.

- **One chassis, many topics.** A new module brings only a `theme` in `modules/<module>/module.ts` (accent pair per
  theme, motif name, default canvas mode). Move it from `PLANNED_TOPICS` to `MODULES` in `src/modules.ts` when it ships.
- **Clay = pressable.** Only buttons, toggles, segmented controls and chips that act. Panels, rows and canvases are flat
  with `--ln` hairlines. Use the new token names (`--s1`, `--ln`, `--acc`, `--hit`/`--miss`/`--fail`), not legacy aliases.
- **Type:** Instrument Serif for display moments only, Geist for UI and reading, Geist Mono for anything a machine prints.
  Icons are inline SVG, never emoji.
- **Units** use the `.bench` workspace (rail, story, instrument); a unit may set `canvas` to override the module default.
  Provenance is a border style: Recorded solid, Simulated dashed, Illustrative dotted.
- **Accessibility:** keyboard operable, visible focus, text contrast ≥ 4.5:1, reduced-motion end states, 44 px touch
  targets on coarse pointers, no state by colour alone, no layout jumps on selection. Show new
  primitives in the design lab (`#/lab/design`).

## Code conventions

- **Simulations** are a pure `model.ts` (plus `model.test.ts`) and a view. If recordings exist, the test must assert
  the model against them (see `modules/docker/sims/stop-timeline/model.test.ts`).
- **Units** are TSX in `modules/<module>/units/`, default export, lazily loaded via `load` in `module.ts`. They use
  the engine blocks in `src/engine/`. MDX is deliberately not used yet.
- **Build only what the next unit needs.** Promote a component to `src/engine/` when a second unit needs it.
- **Styling:** clay (soft shadows) only on chrome and controls; code, terminals and diagrams sit on flat, high-contrast
  canvases. Use the tokens in `src/index.css`. Every animation must have a reduced-motion fallback, and every control
  must work from the keyboard.
- **Shell scripts must use LF line endings** (`.gitattributes` enforces it). A CRLF capture script fails on Linux.

## Recording real outputs

- Practicals run in a Docker 29 sandbox container on a shared capture host. The host and its access details are
  **never written into this repo**: refer to it only as "the capture host" (source ids `lab-host-*` /
  `lab-dind29-*`, url `local:capture-host`).
- The capture host is shared infrastructure. Only create and remove your own `devcore-*` resources, with resource
  limits. Never touch other containers, images, network rules or the daemon config. No experiments that could starve
  the host (out-of-memory, disk filling).
- The sandbox runs cgroup v1, so cgroup v2 behaviour must come from the docs or be labelled.
- Not every concept needs a recording. Record where it adds trust (real output, exit codes, timings).

## Git

- Work on feature branches; `main` is updated through reviewed pull requests.
- End commit messages with the `Co-Authored-By` trailer when Claude wrote the change.
