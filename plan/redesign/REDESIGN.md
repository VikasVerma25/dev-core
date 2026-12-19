# DevCore UI redesign: "Instrument"

Implementation brief for Claude Code. The design was prototyped and reviewed first. This file says what to build and
what must not change.

- **Prototypes:** `prototypes/*.dc.html` (source of the four reviewed screens). They are canvas files, so open the live
  canvas to see them render: https://claude.ai/code/artifact/f6afceba-c475-402d-8404-adb859e57dbf
- **Screenshots:** `screenshots/`. `04-build-cache-unit.png` was taken before two last fixes: the incident note is
  full height and the recorded log shows one line per step (see the prototype source).
- **Tokens:** `tokens.css`, a drop-in for the token block in `src/index.css`. It includes aliases for the old names.

Read `CLAUDE.md`, `README.md` and `plan/stages/STATUS.md` before starting. Work on a branch `redesign/instrument`.

---

## 0. Hard constraints

1. **Do not change learning content.** No edits to unit prose, checks, ladders, glossary, sources, recordings, drill or
   field guide data. The only allowed edits under `modules/docker/` are listed in §6 (emoji → icons, CSS, and the
   optional `canvas` field in `module.ts`).
2. **Keep the architecture:** hash routes, module registry, lazy unit loading, engine components and their props, the
   pure `model.ts` sims, and `progress.ts` (`devcore.progress.v1` keeps its format).
3. **No new npm dependencies.** Fonts load with a `<link>` in `index.html`. Icons are inline SVG.
4. **Accessibility stays at least as good as now.** All controls work from the keyboard, focus is always visible,
   text contrast is ≥ 4.5:1 (3:1 at 24 px and up), every animation has a reduced-motion end state, and live regions
   are kept.
5. `npm test`, `npm run build` and `npm run lint` must pass at the end of every phase.

## 1. Design system

### 1.1 Rules
- **One chassis, many topics.** Neutral graphite (dark) / paper (light) surfaces for every module. A module brings only
  an accent, a motif name and a default canvas mode.
- **Clay = pressable.** `--clay` (raised) only on buttons, toggles, segmented controls and chips that act.
  `--press` = currently on (pressed toggle, selected segment, search field well, current level row). Panels,
  sections, list rows and canvases are flat, separated by 1 px `--ln` hairlines and space. No 24 px radii.
  Radii: 6 chips · 8 controls · 10 canvases and panels.
- **Type:** `--font-display` (Instrument Serif, weight 400) only for display moments: the home headline, the module
  name, unit titles, big counts. One italic accent word at most. `--font-ui` (Geist) for the interface and reading
  text. `--font-mono` (Geist Mono) for anything a machine would print: paths, commands, keys, levels, counts, section
  labels. At most one small uppercase mono label per block; drop the old `.eyebrow` on most blocks.
  - Display 64–128 / 0.9–1.0, tracking −0.02em · Title 28/600 · Section 20–22/600 · Read 16–17/1.65 · UI 13–14/500 ·
    Mono labels 11–12.
- **State colours live inside canvases**, never in chrome: hit `--hit`, miss `--miss`, fail `--fail`.
  Hit vs miss also differ in shape (filled chip vs amber outline).
- **Provenance is a border style:** Recorded = solid `--rec` border with ●; Simulated = dashed `--sim` border with ◇;
  Illustrative = dotted `--ink3` border with ○.
- **Motion carries state:** 120 ms press; 220 ms reveal after a commit; 320 ms per step for cascades (the first miss
  draws an amber rail down every later row); 600 ms level-tick fill, only when a check is passed, never on load.
  Reduced motion jumps to the end state.

### 1.2 Theme switching
- Replace the token block in `src/index.css` with `tokens.css`. Remove the `@media (prefers-color-scheme)` block.
  The legacy aliases at the bottom keep `engine.css`, `unit.css` and every sim's CSS working; migrate the files you
  touch to the new names.
- Add an inline script in `index.html` `<head>` that sets `document.documentElement.dataset.theme` before first paint,
  from `localStorage['devcore.theme']` (`'light' | 'dark'`), falling back to `prefers-color-scheme`. Wrap
  localStorage access in try/catch.
- Add `src/shell/theme.ts` with a `useTheme()` hook (read, toggle, persist), and a theme toggle button in the top bar
  with an `aria-label` that names the theme it switches to (moon / sun stroke icons).
- Fonts in `index.html`:
  `https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=Geist+Mono:wght@400;500&family=Instrument+Serif:ital@0;1&display=swap`
  with a `preconnect`. Also change `<title>` to `DevCore`.
- Global: `:focus-visible { outline: 2px solid var(--acc); outline-offset: 2px }`. Rewrite `.clay-btn` (height 40 /
  32 small / 28 tiny, `--s2` background, 1 px `--ln` border, `--clay`; `aria-pressed='true'` → `--s3` + `--press`;
  `.primary` → `--acc` background with `--on-acc` text, weight 600). `.panel` becomes flat: `--s1` background,
  1 px `--ln` border, 10 px radius, no shadow.

### 1.3 UX refinements (after the first review)
- **Routing:** `document.title` follows the route (`<unit> · DevCore`); after navigation focus moves to `#main`. A route-keyed
  `ErrorBoundary` wraps the lazy `Suspense` so a failed chunk shows Reload / Go home. The loading text appears after 150 ms.
- **Touch:** `@media (pointer: coarse)` raises buttons, segmented controls, rail links and radio rows to 44 px
  (`:root` prefix in `index.css` beats per-component rules).
- **Not colour alone:** a picked check answer carries a "✓ right" / "✗ not quite" mark; an in-progress unit tick is half-filled.
- **Text floor:** mono labels are 12 px (11 px in the palette type badge), never 10.
- **Scrollbars:** thin, token-coloured, global (`index.css`).
- **No layout jumps:** the Docker overview inspector uses `contain: size`, so the map sets the row height and the content below
  never moves when the selection changes. Stacked (≤ 1100 px) it has a fixed height.

## 2. Topic themes

Add an optional `theme` to `ModuleMeta` in `src/shell/types.ts`:

```ts
export type CanvasMode = 'lab' | 'trace' | 'notebook' | 'terminal' | 'map'
export interface ModuleTheme {
  accent: { dark: string; darkBg: string; light: string; lightBg: string } // the --acc / --acc-bg pair per theme
  motif: string        // "The Lab"
  canvas: CanvasMode   // default canvas for this module's instruments
}
// ModuleMeta gains: theme?: ModuleTheme
// UnitMeta gains:   canvas?: CanvasMode   (overrides the module default; metadata only)
```

- Docker: `accent { dark '#4CB8EA', darkBg '#0E2A3A', light '#0A6FA8', lightBg '#E1F0F8' }`, motif `'The Lab'`,
  canvas `'lab'`.
- When a route is inside a module, the Shell sets `--acc`, `--acc-bg` (and `--on-acc`) on the main wrapper from that
  module's theme for the current light/dark mode, and sets `data-module` and `data-canvas` attributes.
- **Planned topics.** Add `PLANNED_TOPICS` in `src/modules.ts` for the home landscape (data from `plan/topics/*.md`):

| id | title | track | motif | accent (dark) | depends on |
|---|---|---|---|---|---|
| python | Python | Languages | Notebook | #E8B04B | none |
| flask-fastapi | Flask / FastAPI | Backend | The Wire | #4FC7C0 | python |
| ai-track | AI track | AI | The Bench | #D88BE6 | python |
| git-github | Git & GitHub | Infrastructure | The Graph | #F0734A | none |
| kubernetes | Kubernetes | Infrastructure | Control room | #8E9BFF | docker |
| mongodb | MongoDB | Data | The Archive | #79C88A | none |
| elasticsearch | Elasticsearch | Data | The Index | #E4789A | links mongodb |

  When a planned topic ships, it moves into `MODULES` with its own `theme`.

## 3. Shell (`src/shell/Shell.tsx`, `shell.css`)

### 3.1 Top bar (56 px, flat, bottom hairline, no shadow)
- Brand mark (inline SVG, 20 px) + "DevCore" → `#/`.
- Outside a module: primary nav (Landscape). Inside a module: `DevCore / ■ Docker` with the accent square, then a module
  tab row (Overview · Glossary · each `mod.pages` entry), with `aria-current="page"` on the active tab.
- On a unit route: a breadcrumb `■ Docker / <part> / <short unit title>` instead of the tabs (the unit has its own rail).
- Right side: search field button (`⌘K` hint) and the theme toggle. **Search (⌘K / Ctrl+K)** is a small command palette:
  a modal `role="dialog"` with an input filtering units (title, situation), glossary terms and module pages of all
  modules; arrow keys + Enter navigate to the hash route; Esc closes and focus returns to the trigger; picking a result moves focus to the new page instead. An empty query lists the last visited unit first. Keep it under
  ~150 lines, no dependency. If you run short on time, ship it last (§7, phase 6).
- Keep the skip link.

### 3.2 Last visited
Add a small store (in `progress.ts` or a new `src/engine/visits.ts`) under key `devcore.lastVisit.v1`:
`{ module, unit, at }`. The Shell writes it when a unit route renders. Same try/catch and `useSyncExternalStore`
pattern as `progress.ts`.

## 4. Screens

### 4.1 Home (`#/`), prototype `Home.dc.html`
1. **Hero row** (wraps on narrow screens): mono status line (`<DATE> · N OF M LEVELS PROVED · X MODULE LIVE, Y PLANNED`,
   computed); display headline "Learn how the tools *really* work." (96 px, `really` italic in accent); the existing lead
   sentence.
2. **Resume panel** (right of the hero, link to the unit): `■ DOCKER / <PART>` and a relative time; unit title in display
   font; the situation line; a 4-segment ladder (proved = `--hit` "L1 ✓", next = accent "L2 NEXT", others `--ln2`); the
   next rung's ladder text from `unit.ladder`; primary button "Resume L<n>". Source: lastVisit, else the first unit with
   an unproved rung. With no progress at all: "Start with *What Docker is for*".
3. **Technology landscape:** a dot-grid canvas (`radial-gradient(var(--ln2) 1px, transparent 1px)` at 22 px on `--s1`),
   column headers by track (LANGUAGES · BACKEND · AI · INFRASTRUCTURE · DATA). Nodes are `<a>` elements: planned =
   dashed `--ln2` border, accent square, mono "motif · needs X"; live modules = solid accent border, display-font name,
   "LIVE · <MOTIF>", a strip of one tick per unit (proved `--hit`, in progress accent, else `--s3`), and
   "24 units · p / 4n levels · 10 parts". Edges = dependencies (an SVG underlay with `aria-hidden`; solid when both ends are
   live, dashed otherwise). Lay it out as CSS grid columns per track, not hard-coded pixels, so new modules slot in. Each
   node's `aria-label` states its name, status and dependency. Below 900 px it becomes a list grouped by track.
4. **Ledger** (a real `<table>`): per part of each live module: Part · Units · levels-proved bar · "p / n".
5. **Practice:** rows with a big display-font count + title + one line + →, for Interview drill (`DRILL.length`), Field
   guide (`GUIDE.length`) and Glossary (`Object.keys(glossary).length`). To avoid importing the big drill file into
   the home bundle, add optional `count?: number` to `ModuleMeta.pages` entries and fill it in `module.ts` from a
   tiny exported constant, or leave the count out. Never hard-code numbers.

### 4.2 Module overview (`#/docker`), prototype `DockerModule.dc.html`
1. **Header:** mono `<TRACK> · MODULE 01 · <MOTIF>`; module title in display font at 128 px; tagline; stat row (units,
   parts, glossary terms, recorded Docker version from `env` data if available, else omit); primary "Resume · <unit>
   L<n>" button.
2. **The mechanism** (two columns, stacks below 1100 px): restyle `HostMap.tsx` / `hostmap.css`. The map is drawn
   on a dot-grid canvas. Host boundary `--bg` with `--ln2` border; the kernel row is separated by a dashed line;
   spots are flat `--s1` boxes with a `--ln2` border; the selected spot gets `--acc-bg` with an accent border. Fix: the
   sub-label must not sit under the PID 1 box (align labels to the top of tall spots). Add selection state inside
   `HostMap`: hover/focus selects a spot (click still navigates). An **inspector aside** shows mono
   `SELECTED · <LABEL>`, the spot's sub-line in display font, the units it opens, the first unit's L1–L4 ladder with
   ✓ / → / plain markers from progress, and the other units with "needs <prereq title>". Keep `HostMap`'s props as
   they are (it reads progress itself).
3. **The route:** replace the `.parts` card grid with stations: a 5-column grid (2 rows for 10 parts; 2–3 columns on
   narrow screens). Each station has a dot + line (done = `--hit`, current part = accent, else `--ln2`), mono
   `NN · NEEDS 01 · 03` (computed: the parts that hold this part's units' prereqs, other than itself; `START` if
   none), the part name, then its units as plain rows: title + four 18×3 px level ticks. The current unit
   (lastVisit) gets an `--acc-bg` background. Planned units: `--ink3` text + "later". Keep the `aria-label` that
   lists the proved levels.

### 4.3 Learning workspace (every unit), prototype `BuildCacheUnit.dc.html`
Units render `<div class="bench">` with `aside.bench-rail` (RungRail), `article.bench-story` and the instrument.
**Restyle these classes; do not edit unit files.**

- **Layout:** `.bench` becomes a full-height workspace below the top bar:
  `grid-template-columns: 236px minmax(0, 470px) minmax(0, 1fr)`, `height: calc(100dvh - 56px)`, no max-width. Each
  column scrolls on its own (`overflow-y: auto; min-height: 0`, children `flex-shrink: 0`). Column borders are
  hairlines. The instrument column has an `--s1` background. Below 1100 px keep today's stacked behaviour (rail as a
  horizontal strip, instrument sticky on top, max 55vh).
- **Unit context:** provide `UnitContext` (`{ mod, unit }`) from the Shell around the unit page. `RungRail` reads
  it (optionally) to show, above the levels: a mono part label (`03 · IMAGES & BUILDS`) and the part's units as links
  (current one with an `--s3` background and `aria-current="page"`). Below: "LEVELS"; each rung is a button with a ring
  dot (proved = filled `--hit`, next = accent ring, else `--ln2`), "L1 · Basics" and the unit's ladder line underneath
  in `--ink3`. The current rung uses `--s2` + `--press`. At the bottom: links to Glossary and the module pages. Its
  props stay the same.
- **Story column:**
  - The h1 uses the display font (44 px). Over it: a mono accent label `UNIT <part>.<n> · L<current> <NAME>`
    (computed in RungRail's context or omitted; never typed into units).
  - `.situation.panel` → an **incident note**: 1 px border, 8 px radius, a header strip (`--s2`, mono 11 px,
    amber dot, "THE SITUATION") via `::before`, body 14/1.6 in `--ink2`.
  - `.rung` sections: hairline top, h2 20/600; `.rung-tag` → a mono accent "L1" without clay.
  - `.predict` → **commit slip:** no tint, a dashed `--ln2` border inside; the legend is a mono accent label
    "YOUR PREDICTION" (+ "· committed, locked" once committed); `.predict-tag` styled as that label.
  - `.reveal` → no left border: a hairline-separated block; its first `<b>` uses `--hit` when correct (keep the markup).
  - `.check` → **verdict:** a 1 px border box with legend "CHECK · PROVES L<n>" in mono; the chosen correct option
    gets `--hit-bg`; the explanation `.check-why` has `--miss-bg` or `--hit-bg`, without a left border.
  - `.task` → a 1 px dashed accent border with a mono "YOUR TASK" label; `.done` in `--hit`.
  - `.interview` / `details` → hairline rows with a summary chevron; no tinted boxes.
  - `.term-word` → a 1.5 px dotted accent underline; `.term-def` → a popover-style card (`--s1`, `--ln2` border,
    `--shadow-pop`, no left border) with the term in bold and a "glossary" label.
  - Tables (`.landscape`): mono 11 px headers, hairline rows.
- **Instrument (canvas):**
  - `.bench-instrument`: no padding or panel look. `.lab` is flat. `.lab-head` is a 1-row toolbar with a hairline
    bottom: a mono mode tag from `data-canvas` (`LAB`, `TRACE`, …) using `--acc-bg` / accent (via `::before` on
    `.lab-head` and the attribute on a wrapper), the h2 at 15/600, the provenance badge, and the lens group pushed
    right.
  - `LensSwitch` → a **segmented control**: a pressed well (`--s2` + `--press`, 3 px padding) with buttons; the active
    one is `--s1` + `--clay`, and each shows its `kbd` number (1/2/3) in `--ink3`. Same props and `aria-pressed`.
  - `.lab-controls` → a toolbar row with a hairline under it ("Change since last build" label + toggle chips).
  - `.canvas` in lab mode → a dot-grid ground (`--ln2` dots at 20 px) for the bench area; content boxes on top use
    `--bg` with a 1 px border and 10 px radius.
  - Build cache rows (`lab.css`): a grid with a 4 px status rail, a mono step number, the instruction in mono 13.5,
    the reason underneath (12 px `--ink2`), and on the right a status chip (CACHED = `--hit-bg` / `--hit` filled;
    REBUILT = amber outline on a `--miss-bg` row) plus the cost in mono. Each row lands with a `translateX(-6px)` →
    0 animation over `--t-step`; none under reduced motion. Keep the existing data attributes.
  - Locked state (`.lab[data-locked]`): drop the 3 px blur. Use `opacity: .35; filter: saturate(.4)` and replace the
    `::after` text with a centred slip (`--s1`, `--ln2` border, a lock stroke icon, "Commit your prediction to run
    the lab"). Keep `inert`.
  - `Recorded` / `CommandAnatomy` → **terminal**: a `--term` background in both themes; a caption bar with a hairline
    holding the ● RECORDED badge (`--rec` solid border), the title, and on the right the env string in mono
    `--term-dim`; `pre` 12 px / 1.6 with one line per row. Keep the props.
  - `.sim-limits` → a hairline `details` at the bottom, mono summary.
  - Canvas modes other than `lab`: implement as CSS variants on `[data-canvas]`. `trace` = horizontal lane stripes
    instead of dots (for the networking units, set `canvas: 'trace'` on `networking-basics`, `service-discovery` and
    `published-ports-firewall` in `module.ts`); `terminal` = `--term` ground; `map` = dots, larger spacing; `notebook`
    = plain `--s1` with a left gutter. Only `lab` and `trace` are used today; document the others in the design lab.

### 4.4 Other pages
- **Glossary:** a mono filter field in a `--press` well; entries as hairline rows: term in 20/600, short in `--ink`,
  "why it exists" in `--ink2`; the focused entry gets an `--acc-bg` background. No cards.
- **Drill / Field guide:** the same chassis; cards become hairline sections; `code` blocks in terminal style;
  `.drill-rate` as segmented controls.
- **Planned / NotFound:** the display-font title, a plain lead, a back link.
- **Design lab (`#/lab/design`)** becomes the living style guide: type scale, both themes' tokens, state chips,
  provenance badges, controls, lens segmented control, canvas-mode swatches (the same sections as
  `prototypes/Main.dc.html`).

## 5. Icons
Replace emoji used as icons with 14–16 px inline stroke SVGs (`stroke="currentColor"`, `stroke-width` 1.6–1.8,
`aria-hidden="true"`, the button keeps its text label): `BuildCacheLab.tsx` (⚡ Fresh CI runner, ▶ docker build),
`src/engine/Player.tsx` (play/pause/step), and check `modules/docker/sims/at-a-glance/scenes.ts`. Text characters
such as → and ✓ inside prose may stay.

## 6. Allowed edits under `modules/`
- `modules/docker/module.ts`: add `theme`, the optional `canvas` on the three networking units, and optional page
  `count`s. Nothing else.
- `modules/docker/HostMap.tsx` + `hostmap.css`: restyle and the inspector (§4.2).
- `modules/docker/sims/**/*.css`: token migration and restyle.
- `modules/docker/sims/**/*Lab.tsx`: icons only (§5), plus class names where a restyle needs one. No behaviour
  changes; `model.ts` files are untouched.
- `modules/docker/units/unit.css`: restyle. Unit `.tsx` files: **no edits.**

## 7. Phases (commit after each; tests, build and lint green each time)
1. Tokens, fonts, theme script + toggle, global primitives (`.clay-btn`, `.panel`, `.badge`, focus).
2. Module theme plumbing (`ModuleTheme`, accent variables, `data-canvas`), `PLANNED_TOPICS`, lastVisit store,
   `UnitContext`.
3. Top bar + Home.
4. Module overview (header, HostMap + inspector, route).
5. Workspace + engine blocks (RungRail, Predict, Check, Term, Lens, Recorded, CommandAnatomy, Player) + every lab's CSS.
   Go through all 24 units in both themes; fix anything a sim's CSS hard-codes (grep for `#`-colours and `rgb(` in
   `modules/docker/sims`).
6. Glossary, Drill, Field guide, Planned, Design lab, command palette.
7. Update `plan/stages/STATUS.md` (S1 design language: second cut; S6 system map: home landscape + resume) and README
   "How a unit works" if the wording about the bench changes.

## 8. Acceptance checklist
- [ ] Home, Docker overview and the Build cache unit match the prototypes at 1440 px in both themes.
- [ ] Every Docker unit, the drill, the field guide and the glossary render correctly in light and dark; no leftover
      lavender/indigo colours (`grep -rn "4b5bd6\|e9ecf3\|8391ff" src modules` returns nothing).
- [ ] The theme toggle persists across reloads and there's no flash of the wrong theme.
- [ ] Clay appears only on controls (check `.panel`, list rows and the top bar have no shadow).
- [ ] Keyboard: Tab order is logical on all screens; lens keys 1/2/3 still work; ⌘K opens and Esc closes the
      palette, with focus restored; focus rings are visible on dark and light.
- [ ] With reduced motion on, cascades, reveals and tick fills jump to their end state; live regions still announce.
- [ ] Contrast spot-check: `--ink3` text on `--bg`, `--s1` and `--s2` in both themes is ≥ 4.5:1; status chip text too.
- [ ] Below 1100 px: the workspace stacks; the landscape turns into a grouped list; the route becomes 2 columns; nothing
      overflows at 375 px.
- [ ] Progress from before the redesign (`devcore.progress.v1`) still shows correctly.
- [ ] `npm test`, `npm run build`, `npm run lint` pass. `package.json` dependencies are unchanged.
