import { LensSwitch, type LensId } from '../../../../src/engine/Lens'
import { Recorded } from '../../../../src/engine/Recorded'
import { averageCpus, burst, PERIOD, spread, type Burst } from './model'
import './cpu.css'

const raw = import.meta.glob('../../recorded/cpu/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const file = (n: string) => raw[`../../recorded/cpu/${n}.txt`]
const ENV = 'Docker 29.10.2 · cgroup v1 · 2026-12-18'
const CPUS: (number | null)[] = [null, 2, 1, 0.5]
const REC: Record<string, string> = { null: '02-burst-nolimit', 1: '03-burst-cpus1', 0.5: '04-burst-cpus05' }

export interface CpuCfg { cpus: number | null; burst: Burst; phase: number }

export function CpuLab({ cfg, onChange, locked, lens, onLens }: {
  cfg: CpuCfg
  onChange: (c: CpuCfg) => void
  locked: boolean
  lens: LensId
  onLens: (l: LensId) => void
}) {
  const one = burst(cfg.cpus, cfg.burst, cfg.phase)
  const range = spread(cfg.cpus, cfg.burst)
  const free = burst(null, cfg.burst).wall
  const isRecorded = cfg.burst.workers === 2 && cfg.burst.cpuMs === 60 && String(cfg.cpus) in REC
  const rec = isRecorded ? REC[String(cfg.cpus)] : undefined
  const set = (p: Partial<CpuCfg>) => onChange({ ...cfg, ...p })
  const span = Math.max(one.wall, PERIOD) // ms shown
  const cells = Math.ceil(span / 2) // one cell per 2 ms

  return (
    <section className="panel lab cpulab" aria-label="CPU throttling lab" data-locked={locked || undefined}>
      <header className="lab-head">
        <h2>CPU throttling lab</h2>
        <span className={`badge ${rec ? 'recorded' : 'simulated'}`} title={rec ? 'Recorded on Docker 29.10.2 (timing range, not this exact phase)' : 'Simulated from the CFS quota rule'}>
          {rec ? 'Matches a recording' : 'Simulated'}
        </span>
        <LensSwitch value={lens} onChange={onLens} />
      </header>

      <div className="lab-body" inert={locked || undefined}>
        <fieldset className="cpu-controls">
          <legend>--cpus</legend>
          {CPUS.map((c) => <button key={String(c)} type="button" className="clay-btn" aria-pressed={cfg.cpus === c} onClick={() => set({ cpus: c })}>{c === null ? 'no limit' : c}</button>)}
        </fieldset>
        <fieldset className="cpu-controls">
          <legend>One request fans out to</legend>
          {[1, 2, 4].map((w) => <button key={w} type="button" className="clay-btn" aria-pressed={cfg.burst.workers === w} onClick={() => set({ burst: { ...cfg.burst, workers: w } })}>{w} worker{w > 1 ? 's' : ''}</button>)}
          {[20, 60, 120].map((c) => <button key={c} type="button" className="clay-btn" aria-pressed={cfg.burst.cpuMs === c} onClick={() => set({ burst: { ...cfg.burst, cpuMs: c } })}>{c} ms CPU each</button>)}
        </fieldset>
        <label className="cpu-range">
          Request arrives <b>{cfg.phase} ms</b> into a 100 ms period
          <input type="range" min={0} max={99} value={cfg.phase} onChange={(e) => set({ phase: Number(e.target.value) })} />
        </label>

        <div className="canvas">
          <div className="file-title">One request, 2 ms per cell · lines mark new 100 ms periods</div>
          <div className="cpu-track" role="img" aria-label={`Takes ${one.wall} ms; ${one.timeline.filter((s) => s.throttled).length / 10} ms of it throttled`}>
            {Array.from({ length: cells }, (_, i) => {
              const s = one.timeline[i * 20]
              const boundary = ((cfg.phase + i * 2) % PERIOD) < 2 && i > 0
              return <span key={i} className="cpu-cell" data-run={(s && !s.throttled) || undefined} data-wait={s?.throttled || undefined} data-boundary={boundary || undefined} />
            })}
          </div>
          <div className="cpu-result" role="status" data-bad={one.wall > free * 1.2 || undefined}>
            <span>this request: <b>{one.wall} ms</b> (without a limit: {free} ms)</span>
            <span>over all arrival times: <b>{range.min}–{range.max} ms</b></span>
            <span>average use at 1 request/s: <b>{averageCpus(cfg.burst, 1000).toFixed(2)} CPUs</b></span>
          </div>
        </div>

        {rec && <Recorded title={`Recording: 20 bursts like this, ${rec}`} env={ENV} text={file(rec)} />}

        {lens === 'production' && (
          <div className="canvas internals">
            <p><b>The dashboard says idle.</b> During the throttled run, docker stats showed about 9% CPU, while each request took 200 ms instead of 60. Averages hide throttling; <code>nr_throttled</code> and <code>throttled_time</code> in the cgroup show it.</p>
            <Recorded title="docker stats during the --cpus 0.5 bursts" env={ENV} text={file('05-stats')} />
          </div>
        )}

        {lens === 'internals' && (
          <div className="canvas internals">
            <p><b>What --cpus writes:</b> a quota per period. <code>--cpus 0.5</code> is 50,000 µs of CPU time every 100,000 µs, usable on any number of cores at once. Two busy threads spend it in 25 ms and then wait 75 ms.</p>
            <p><b>What the app sees:</b> all 8 CPUs. Only <code>--cpuset-cpus</code> changes what <code>nproc</code> and the affinity mask report.</p>
            <Recorded title="Quota files, and the CPU count the app sees" env={ENV} text={file('01-what-app-sees')} />
          </div>
        )}
      </div>
    </section>
  )
}
