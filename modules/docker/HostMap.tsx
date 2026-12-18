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

export function HostMap({ units }: { units: UnitMeta[] }) {
  const status = (id: string) => units.find((u) => u.id === id)?.status ?? 'planned'
  const title = (id: string) => units.find((u) => u.id === id)?.title ?? id
  return (
    <figure className="hostmap">
      <svg viewBox="0 0 900 450" role="group" aria-label="Map of a Docker host. Each part links to the unit that explains it.">
        <rect className="hm-host" x="20" y="20" width="680" height="420" rx="22" />
        <text className="hm-caption" x="40" y="40">Your machine (the Docker host)</text>
        <text className="hm-caption" x="40" y="374">Linux kernel</text>
        <path className="hm-flow" d="M 700 165 L 740 165" />
        {SPOTS.map((s, i) => (
          <a key={i} href={`#/docker/${s.unit}`} aria-label={`${s.label}: ${title(s.unit)}`} data-status={status(s.unit)} className="hm-spot">
            <rect x={s.x} y={s.y} width={s.w} height={s.h} rx="12" />
            <text x={s.x + 12} y={s.y + (s.sub ? 22 : s.h / 2 + 5)} className="hm-label">{s.label}</text>
            {s.sub && <text x={s.x + 12} y={s.y + 40} className="hm-sub">{s.sub}</text>}
          </a>
        ))}
      </svg>
      <figcaption>
        Pick any part of the machine. <span className="hm-key draft">Ready</span> <span className="hm-key planned">Coming later</span>
      </figcaption>
    </figure>
  )
}
