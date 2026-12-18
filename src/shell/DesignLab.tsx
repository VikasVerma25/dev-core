import { useState } from 'react'
import { Check } from '../engine/Check'
import { CommandAnatomy } from '../engine/CommandAnatomy'
import { LensSwitch, type LensId } from '../engine/Lens'
import { Predict } from '../engine/Predict'
import { Recorded } from '../engine/Recorded'
import { RungRail, type Rung } from '../engine/RungRail'
import { Term } from '../engine/Term'
import type { CanvasMode } from './types'
import './designlab.css'

// Living style guide (#/lab/design): every primitive in one place. Both themes' tokens are shown side by side.
const SURFACES = ['bg', 's1', 's2', 's3', 'ln', 'ln2']
const INK = ['ink', 'ink2', 'ink3']
const STATE = ['hit', 'hit-bg', 'miss', 'miss-bg', 'fail', 'fail-bg', 'rec', 'sim', 'acc', 'acc-bg', 'term']
const MODES: { id: CanvasMode; note: string; used: boolean }[] = [
  { id: 'lab', note: 'Dot grid, 20px. Default for the Docker module.', used: true },
  { id: 'trace', note: 'Horizontal lane stripes. Networking units.', used: true },
  { id: 'terminal', note: 'Dark terminal ground.', used: false },
  { id: 'map', note: 'Dot grid, 32px.', used: false },
  { id: 'notebook', note: 'Plain surface with a left gutter.', used: false },
]
const SCALE: [string, string, string][] = [
  ['Display 96 / 0.92', 'display', 'Learn how the tools really work.'],
  ['Unit title 44 / 1', 'unit', 'Why does every build reinstall everything?'],
  ['Title 28 / 600', 'title', 'Docker ledger'],
  ['Section 20 / 600', 'section', 'Images are built in layers'],
  ['Read 16 / 1.65', 'read', 'A Dockerfile is a recipe. docker build follows it and produces an image.'],
  ['UI 14 / 500', 'ui', 'Edit requirements.txt (dependencies)'],
  ['Mono label 11', 'mono', 'UNIT 03.1 · L1 BASICS'],
]

function Tokens({ theme }: { theme: 'dark' | 'light' }) {
  return (
    <div className="dl-tokens" data-theme={theme}>
      <p className="mono-line">{theme.toUpperCase()}</p>
      {[SURFACES, INK, STATE].map((row, i) => (
        <div key={i} className="dl-swatches">
          {row.map((s) => (
            <div key={s}><span style={{ background: `var(--${s})` }} />{s}</div>
          ))}
        </div>
      ))}
    </div>
  )
}

export default function DesignLab() {
  const [lens, setLens] = useState<LensId>('surface')
  const [rung, setRung] = useState<Rung>(2)
  const [pred, setPred] = useState<Set<string> | null>(null)
  return (
    <div className="page wide designlab">
      <p className="eyebrow">DevCore · Instrument</p>
      <h1>Design lab</h1>
      <p className="lead">One chassis, many topics. Clay means pressable; everything else is flat. Use the theme toggle to see the whole page switch.</p>

      <h2>Type</h2>
      <div className="dl-scale">
        {SCALE.map(([label, k, text]) => (
          <div key={k}><code>{label}</code><span className={`dl-t-${k}`}>{text}</span></div>
        ))}
      </div>

      <h2>Tokens, both themes</h2>
      <div className="dl-themes">
        <Tokens theme="dark" />
        <Tokens theme="light" />
      </div>

      <h2>State and provenance</h2>
      <p>State colours live inside canvases, never in chrome. Hit and miss also differ in shape.</p>
      <div className="dl-row">
        <span className="dl-chip hit">CACHED</span>
        <span className="dl-chip miss">REBUILT</span>
        <span className="dl-chip fail">FAILED</span>
        <span className="badge recorded">Recorded</span>
        <span className="badge simulated">Simulated</span>
        <span className="badge illustrative">Illustrative</span>
      </div>

      <h2>Controls</h2>
      <div className="dl-row">
        <button className="clay-btn">Default</button>
        <button className="clay-btn primary">Primary</button>
        <button className="clay-btn" aria-pressed="true">Pressed</button>
        <button className="clay-btn small">Small</button>
        <button className="clay-btn tiny">Tiny</button>
        <button className="clay-btn" disabled>Disabled</button>
        <LensSwitch value={lens} onChange={setLens} />
      </div>

      <h2>Canvas modes</h2>
      <p>Set per module (<code>theme.canvas</code>) and overridden per unit (<code>canvas</code>). Only lab and trace are used today.</p>
      <div className="dl-modes">
        {MODES.map((m) => (
          <figure key={m.id} data-canvas={m.id}>
            <div className="lab-body" />
            <figcaption><code>{m.id}</code>{m.used ? ' · in use' : ' · reserved'}<br />{m.note}</figcaption>
          </figure>
        ))}
      </div>

      <h2>Motion</h2>
      <ul className="dl-motion">
        <li><code>--t-press</code> 120 ms: press, toggle</li>
        <li><code>--t-reveal</code> 220 ms: answer reveal after a commit</li>
        <li><code>--t-step</code> 320 ms: one step of a cascade</li>
        <li><code>--t-progress</code> 600 ms: level tick fill, only when a check is passed</li>
        <li>Reduced motion: every duration is 0 and animations jump to their end state.</li>
      </ul>

      <h2>Rung rail · panel</h2>
      <div className="dl-rail">
        <RungRail current={rung} proved={new Set([1])} onJump={setRung} />
        <div className="panel">Panels are flat: a hairline and space, no shadow.</div>
      </div>

      <h2>Learning blocks</h2>
      <p>
        Inline term:{' '}
        <Term href="#/lab/design" entry={{ term: 'Layer', short: 'One set of filesystem changes inside an image.', explain: 'Example entry.', why: 'Example.', sources: [] }}>
          layer
        </Term>
      </p>
      <Predict question="Example prediction" options={[{ id: 'a', label: 'Option A' }, { id: 'b', label: 'Option B' }]} committed={pred} onCommit={setPred} />
      <Check question="Example check" onPass={() => {}} options={[{ id: 'a', label: 'Right', correct: true, why: 'Because.' }, { id: 'b', label: 'Wrong', why: 'Because not.' }]} />
      <CommandAnatomy
        parts={[
          { text: 'docker run', note: 'Create and start a container' },
          { text: '-d', note: 'Run in the background (detached)' },
          { text: '-p 8000:8000', note: 'Publish container port 8000 on host port 8000' },
          { text: 'tally', note: 'The image to start from' },
        ]}
      />
      <Recorded title="Example recorded output" env="Docker 29.10.2 · 2026-12-18" text={'#6 [2/4] WORKDIR /app\n#6 CACHED'} />
    </div>
  )
}
