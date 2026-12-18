import { LensSwitch, type LensId } from '../../../../src/engine/Lens'
import { Recorded } from '../../../../src/engine/Recorded'
import { GB, growth, SETUPS, type Setup } from './model'
import './logs.css'

const raw = import.meta.glob('../../recorded/logs/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const file = (n: string) => raw[`../../recorded/logs/${n}.txt`]
const ENV = 'Docker 29.10.2 · 2026-12-18'
const DAYS = 60
const FREE = [5, 20, 50]

const fmt = (b: number) => (b >= GB ? `${(b / GB).toFixed(1)} GB` : `${Math.round(b / 1e6)} MB`)

export function LogDiskLab({ setup, rate, free, onChange, locked, lens, onLens }: {
  setup: Setup
  rate: number
  free: number
  onChange: (c: { setup: Setup; rate: number; free: number }) => void
  locked: boolean
  lens: LensId
  onLens: (l: LensId) => void
}) {
  const g = growth(setup, rate, free * GB)
  const set = (patch: Partial<{ setup: Setup; rate: number; free: number }>) => onChange({ setup, rate, free, ...patch })
  const max = free * GB * 1.1 // a full disk is a flat line at the free-space mark
  const pts = Array.from({ length: DAYS + 1 }, (_, d) => `${(d / DAYS) * 300},${100 - (Math.min(g.usedAfter(d), free * GB) / max) * 100}`).join(' ')
  const freeY = 100 - ((free * GB) / max) * 100

  return (
    <section className="panel lab loglab" aria-label="Log disk lab" data-locked={locked || undefined}>
      <header className="lab-head">
        <h2>Log disk lab</h2>
        <span className="badge simulated" title="Arithmetic from per-line sizes measured on Docker 29.10.2 and documented caps">Simulated · recorded sizes</span>
        <LensSwitch value={lens} onChange={onLens} />
      </header>

      <div className="lab-body" inert={locked || undefined}>
        <fieldset className="lg-controls">
          <legend>Logging setup</legend>
          {(Object.keys(SETUPS) as Setup[]).map((s) => (
            <button key={s} type="button" className="clay-btn" aria-pressed={setup === s} onClick={() => set({ setup: s })}>{SETUPS[s].label}</button>
          ))}
        </fieldset>
        <label className="lg-range">
          Log lines per second <b>{rate}</b>
          <input type="range" min={1} max={500} value={rate} onChange={(e) => set({ rate: Number(e.target.value) })} />
        </label>
        <fieldset className="lg-controls">
          <legend>Free disk on the server</legend>
          {FREE.map((f) => <button key={f} type="button" className="clay-btn" aria-pressed={free === f} onClick={() => set({ free: f })}>{f} GB</button>)}
        </fieldset>

        <div className="canvas">
          <code>$ docker run -d {SETUPS[setup].flags && `${SETUPS[setup].flags} `}tally</code>
          <svg viewBox="-2 -4 304 110" className="lg-chart" role="img" aria-label={`Log size over ${DAYS} days`}>
            <line x1="0" x2="300" y1={freeY} y2={freeY} className="lg-free" />
            <text x="2" y={freeY - 2} className="lg-label">free disk: {free} GB</text>
            <polyline points={pts} className="lg-line" />
            <text x="300" y="104" textAnchor="end" className="lg-label">{DAYS} days</text>
          </svg>
          <div className="lg-result" role="status" data-bad={g.daysUntilFull !== null && g.daysUntilFull <= DAYS ? true : undefined}>
            <span>grows <b>{fmt(g.bytesPerDay)}</b> a day</span>
            <span>{g.daysUntilFull === null ? <>stops at <b>{fmt(SETUPS[setup].cap)}</b></> : <>disk full after <b>{g.daysUntilFull.toFixed(1)} days</b></>}</span>
            <span>docker logs reaches back {g.historyHours === Infinity ? <b>to the start</b> : <b>{g.historyHours < 48 ? `${g.historyHours.toFixed(1)} h` : `${(g.historyHours / 24).toFixed(1)} days`}</b>}</span>
          </div>
        </div>

        {lens === 'production' && (
          <div className="canvas internals">
            <p><b>Finding the culprit.</b> <code>docker system df</code> counts images, writable layers, volumes and build cache, but not log files: here the containers show 2.1 MB while their logs take about 14 MB. Look at the container directories instead:</p>
            <Recorded title="docker system df vs the log directories" env={ENV} text={file('05-diagnose')} />
          </div>
        )}

        {lens === 'internals' && (
          <div className="canvas internals">
            <p><b>What is on disk.</b> json-file stores every line as a JSON object with the stream and a nanosecond timestamp, which is why a 75-character line took about 143 bytes. The <code>local</code> driver used about 100 bytes per line here.</p>
            <Recorded title="The json-file log of one container" env={ENV} text={file('02-json-file')} />
          </div>
        )}
      </div>
    </section>
  )
}
