import { useState } from 'react'
import { useProgress } from '../../src/engine/progress'
import { useLastVisit } from '../../src/engine/visits'
import type { UnitMeta } from '../../src/shell/types'
import './hostmap.css'

// Module home: the Docker host drawn as an architecture; each part is a door into its unit.
type Spot = { unit: string; x: number; y: number; w: number; h: number; label: string; sub?: string }

const SPOTS: Spot[] = [
  { unit: 'docker-run-trace', x: 40, y: 50, w: 150, h: 54, label: 'docker CLI', sub: 'you type here' },
  { unit: 'docker-run-trace', x: 210, y: 50, w: 470, h: 54, label: 'Docker Engine → containerd → runc', sub: 'what starts containers' },
  { unit: 'build-cache', x: 40, y: 130, w: 200, h: 140, label: 'Images', sub: 'stacks of layers' },
  { unit: 'container-is-a-process', x: 270, y: 130, w: 195, h: 140, label: 'Container: tally-api', sub: 'just a process' },
  { unit: 'memory-limits', x: 485, y: 130, w: 195, h: 140, label: 'Container: tally-worker', sub: 'with limits' },
  { unit: 'pid1-and-signals', x: 290, y: 205, w: 70, h: 40, label: 'PID 1' },
  { unit: 'networking-basics', x: 270, y: 292, w: 410, h: 40, label: 'bridge network', sub: 'ports · DNS' },
  { unit: 'data-persistence', x: 40, y: 292, w: 200, h: 64, label: 'Volume', sub: 'data that outlives containers' },
  { unit: 'container-is-a-process', x: 40, y: 380, w: 200, h: 44, label: 'namespaces' },
  { unit: 'memory-limits', x: 260, y: 380, w: 200, h: 44, label: 'cgroups' },
  { unit: 'build-cache', x: 480, y: 380, w: 200, h: 44, label: 'overlayfs' },
  { unit: 'image-anatomy', x: 740, y: 130, w: 140, h: 70, label: 'Registry', sub: 'push · pull' },
]

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

export function HostMap({ units }: { units: UnitMeta[] }) {
  const progress = useProgress()
  const visit = useLastVisit()
  const [sel, setSel] = useState(() => Math.max(0, SPOTS.findIndex((s) => s.unit === visit?.unit)))
  const find = (id: string) => units.find((u) => u.id === id)
  const status = (id: string) => find(id)?.status ?? 'planned'
  const title = (id: string) => find(id)?.title ?? id

  const spot = SPOTS[sel]
  const unit = find(spot.unit)
  const mates = unit ? units.filter((u) => u.part === unit.part) : []
  const proved = progress[`docker/${spot.unit}`] ?? []
  const next = ([1, 2, 3, 4] as const).find((r) => !proved.includes(r))

  return (
    <div className="mechanism">
      <figure className="hostmap">
        <svg viewBox="0 0 900 450" role="group" aria-label="Map of a Docker host. Each part links to the unit that explains it.">
          <rect className="hm-host" x="20" y="20" width="680" height="420" rx="10" />
          <text className="hm-caption" x="40" y="40">Your machine · the Docker host</text>
          <path className="hm-kernel" d="M 20 360 L 700 360" />
          <text className="hm-caption" x="40" y="376">Linux kernel</text>
          <path className="hm-flow" d="M 700 165 L 740 165" />
          {SPOTS.map((s, i) => (
            <a
              key={i} href={`#/docker/${s.unit}`} aria-label={`${s.label}: ${title(s.unit)}`} data-status={status(s.unit)} data-sel={i === sel || undefined}
              className="hm-spot" onMouseEnter={() => setSel(i)} onFocus={() => setSel(i)}
            >
              <rect x={s.x} y={s.y} width={s.w} height={s.h} rx="6" />
              <text x={s.x + 12} y={s.sub ? s.y + (s.h < 50 ? 17 : 22) : s.h > 60 ? s.y + 22 : s.y + s.h / 2 + 5} className="hm-label">{s.label}</text>
              {s.sub && <text x={s.x + 12} y={s.y + (s.h < 50 ? 32 : 40)} className="hm-sub">{s.sub}</text>}
            </a>
          ))}
        </svg>
        <figcaption>
          Hover or focus a part to inspect it; click to open. <span className="hm-key draft">Ready</span> <span className="hm-key planned">Coming later</span>
        </figcaption>
      </figure>

      <aside className="hm-inspector" aria-label="Selected part">
        <div className="hm-insp-head">
          <p className="mono-line">SELECTED · {spot.label.toUpperCase()}</p>
          <p className="display hm-insp-title">{cap(spot.sub ?? spot.label)}</p>
          {unit && <p className="hm-insp-sub">Opens {mates.length} unit{mates.length === 1 ? '' : 's'} in {unit.part}.</p>}
        </div>
        {unit && (
          <div className="hm-insp-body">
            <a className="hm-insp-unit" href={`#/docker/${unit.id}`}>{unit.title}</a>
            {unit.ladder && (
              <ul className="hm-ladder">
                {(['L1', 'L2', 'L3', 'L4'] as const).map((k, i) => {
                  const r = (i + 1) as 1 | 2 | 3 | 4
                  return (
                    <li key={k} data-state={proved.includes(r) ? 'proved' : next === r ? 'next' : undefined}>
                      <code>{k} <span aria-hidden="true">{proved.includes(r) ? '✓' : next === r ? '→' : ''}</span></code>
                      <span>{unit.ladder![k]}{proved.includes(r) && <span className="sr-only"> (proved)</span>}{next === r && <span className="sr-only"> (next)</span>}</span>
                    </li>
                  )
                })}
              </ul>
            )}
            {mates.filter((u) => u.id !== unit.id).map((u) => {
              const pre = find(u.prereqs[0])
              return (
                <a key={u.id} className="hm-insp-other" href={`#/docker/${u.id}`}>
                  <span>{u.title}</span>
                  {pre && <small>needs {pre.title}</small>}
                </a>
              )
            })}
          </div>
        )}
      </aside>
    </div>
  )
}
