import { useState } from 'react'
import { Check } from '../engine/Check'
import { CommandAnatomy } from '../engine/CommandAnatomy'
import { LensSwitch, type LensId } from '../engine/Lens'
import { Predict } from '../engine/Predict'
import { Recorded } from '../engine/Recorded'
import { RungRail, type Rung } from '../engine/RungRail'
import { Term } from '../engine/Term'

// Living style guide (#/lab/design): every primitive in one place, in the current theme.
const SWATCHES = ['bg', 'surface-1', 'surface-2', 'canvas', 'ink', 'ink-2', 'primary', 'secondary', 'ok', 'warn', 'fail', 'simulated', 'recorded', 'term']

export default function DesignLab() {
  const [lens, setLens] = useState<LensId>('surface')
  const [rung, setRung] = useState<Rung>(2)
  const [pred, setPred] = useState<Set<string> | null>(null)
  return (
    <div className="page wide">
      <h1>Design lab</h1>
      <p className="lead">Clay for chrome and controls, flat canvas for code and diagrams. Switch your OS theme to check dark mode.</p>

      <h2>Colour tokens</h2>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
        {SWATCHES.map((s) => (
          <div key={s} style={{ textAlign: 'center', fontSize: '0.75rem' }}>
            <div style={{ width: 72, height: 48, borderRadius: 12, background: `var(--${s})`, border: '1px solid var(--line)' }} />
            {s}
          </div>
        ))}
      </div>

      <h2 style={{ marginTop: '2rem' }}>Controls</h2>
      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <button className="clay-btn">Default</button>
        <button className="clay-btn primary">Primary</button>
        <button className="clay-btn" aria-pressed="true">Pressed</button>
        <button className="clay-btn" disabled>Disabled</button>
        <span className="badge simulated">Simulated</span>
        <span className="badge recorded">Recorded</span>
        <LensSwitch value={lens} onChange={setLens} />
      </div>

      <h2 style={{ marginTop: '2rem' }}>Rung rail · panel</h2>
      <div style={{ display: 'grid', gridTemplateColumns: '12rem 1fr', gap: '2rem' }}>
        <RungRail current={rung} proved={new Set([1])} onJump={setRung} />
        <div className="panel">A raised clay panel. Text inside stays on flat colour for contrast.</div>
      </div>

      <h2 style={{ marginTop: '2rem' }}>Learning blocks</h2>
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
