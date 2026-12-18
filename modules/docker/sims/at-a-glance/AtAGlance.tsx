import { useState } from 'react'
import { LensSwitch, type LensId } from '../../../../src/engine/Lens'
import { Player } from '../../../../src/engine/Player'
import { T } from '../../units/T'
import { internals, lifecycle, pipeline, type Scene } from './scenes'
import './glance.css'

const SCENES: Record<LensId, { scene: Scene; title: string }> = {
  surface: { scene: lifecycle, title: 'From Dockerfile to running containers' },
  production: { scene: pipeline, title: 'Docker in a delivery pipeline' },
  internals: { scene: internals, title: 'What a container really is' },
}

export function AtAGlance({ lens, onLens }: { lens: LensId; onLens: (l: LensId) => void }) {
  const [frame, setFrame] = useState(0)
  const { scene, title } = SCENES[lens]
  const f = scene.frames[frame]
  const seen = new Set(scene.frames.slice(0, frame + 1).flatMap((x) => x.on))
  const state = (id: string) => (f.on.includes(id) ? 'on' : seen.has(id) ? 'seen' : 'hidden')
  const terms = scene.nodes.filter((n) => n.term && f.on.includes(n.id))

  return (
    <section className="panel glance" aria-label="Docker at a glance">
      <header className="lab-head">
        <h2>{title}</h2>
        <span className="badge simulated" title="A diagram, not a recording">Illustrative</span>
        <LensSwitch value={lens} onChange={onLens} />
      </header>
      <div className="canvas">
        <svg viewBox="0 0 770 310" aria-hidden="true">
          <defs>
            <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0 0 L10 5 L0 10 z" className="gl-arrowhead" />
            </marker>
          </defs>
          {scene.edges.map((e) => (
            <g key={e.id} className="gl-edge" data-state={state(e.id)}>
              <path d={e.d} markerEnd="url(#arrow)" />
              {e.label && <text x={e.lx} y={e.ly}>{e.label}</text>}
            </g>
          ))}
          {scene.nodes.map((n) => (
            <g key={n.id} className="gl-node" data-state={state(n.id)} data-kind={n.kind ?? 'box'}>
              {n.kind === 'stack' && [8, 4].map((o) => <rect key={o} x={n.x + o} y={n.y - o} width={n.w} height={n.h} rx="10" className="gl-shadow" />)}
              <rect x={n.x} y={n.y} width={n.w} height={n.h} rx="10" />
              <text x={n.x + 10} y={n.y + 26} className="gl-label">{n.label}</text>
              {n.sub && <text x={n.x + 10} y={n.y + 48} className="gl-sub">{n.sub}</text>}
            </g>
          ))}
        </svg>
      </div>
      <p className="gl-caption" aria-live="polite">{f.caption}</p>
      {terms.length > 0 && (
        <p className="gl-terms">
          Terms here: {terms.map((n, i) => <span key={n.id}>{i > 0 && ' · '}<T id={n.term!} /></span>)}
        </p>
      )}
      <Player count={scene.frames.length} index={frame} onIndex={setFrame} label={title} />
    </section>
  )
}
