import { LensSwitch, type LensId } from '../../../../src/engine/Lens'
import { Recorded } from '../../../../src/engine/Recorded'
import { run, type Mode, type Run } from './model'
import './memory.css'

const raw = import.meta.glob('../../recorded/memory/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const file = (n: string) => raw[`../../recorded/memory/${n}.txt`]
const ENV = 'Docker 29.10.2 · cgroup v1 · 2026-12-18'
const LIMITS: (number | null)[] = [64, 128, 256, 512, null]
const CSVS = [50, 100, 200, 400]

const recordingFor = (r: Run) => (r.limit === 64 && r.csv === 200 ? (r.mode === 'pid1' ? '01-pid1-oom' : '02-child-oom') : undefined)

export function MemoryLab({ cfg, onChange, locked, lens, onLens }: {
  cfg: Run
  onChange: (r: Run) => void
  locked: boolean
  lens: LensId
  onLens: (l: LensId) => void
}) {
  const out = run(cfg)
  const rec = recordingFor(cfg)
  const set = (p: Partial<Run>) => onChange({ ...cfg, ...p })
  const top = Math.max(cfg.limit ?? 0, ...out.steps, 64) * 1.1
  const bars = Math.ceil(cfg.csv / 10)

  return (
    <section className="panel lab memlab" aria-label="Memory lab" data-locked={locked || undefined}>
      <header className="lab-head">
        <h2>Memory lab</h2>
        <span className={`badge ${rec ? 'recorded' : 'simulated'}`} title={rec ? 'This case was recorded on Docker 29.10.2' : 'Simulated with the per-process overhead measured on Docker 29.10.2'}>
          {rec ? 'Matches a recording' : 'Simulated'}
        </span>
        <LensSwitch value={lens} onChange={onLens} />
      </header>

      <div className="lab-body" inert={locked || undefined}>
        <fieldset className="mem-controls">
          <legend>-m (memory limit)</legend>
          {LIMITS.map((l) => <button key={String(l)} type="button" className="clay-btn" aria-pressed={cfg.limit === l} onClick={() => set({ limit: l })}>{l === null ? 'none' : `${l}m`}</button>)}
        </fieldset>
        <fieldset className="mem-controls">
          <legend>Tonight's CSV</legend>
          {CSVS.map((c) => <button key={c} type="button" className="clay-btn" aria-pressed={cfg.csv === c} onClick={() => set({ csv: c })}>{c} MB</button>)}
        </fieldset>
        <fieldset className="mem-controls">
          <legend>The import runs in</legend>
          {(['pid1', 'child'] as Mode[]).map((m) => <button key={m} type="button" className="clay-btn" aria-pressed={cfg.mode === m} onClick={() => set({ mode: m })}>{m === 'pid1' ? 'the main process (PID 1)' : 'a child process'}</button>)}
        </fieldset>

        <div className="canvas">
          <div className="file-title">Container memory as the import loads 10 MB chunks</div>
          <div className="mem-chart" role="img" aria-label={`${out.steps.length} of ${bars} chunks loaded${out.killed ? ', then killed' : ''}`}>
            {cfg.limit !== null && <span className="mem-limit" style={{ bottom: `${(cfg.limit / top) * 100}%` }}>limit {cfg.limit} MiB</span>}
            {Array.from({ length: bars }, (_, i) => {
              const v = out.steps[i]
              const dead = i === out.steps.length && out.killed
              return <span key={i} className="mem-bar" data-dead={dead || undefined} data-none={v === undefined && !dead || undefined} style={{ height: `${((v ?? (dead ? cfg.limit! : 0)) / top) * 100}%` }} />
            })}
          </div>
          <div className="mem-result" role="status" data-bad={out.killed || undefined}>
            {out.killed ? (
              cfg.mode === 'pid1'
                ? <span>Killed after <b>{out.loaded} MB</b>. Container exited with <b>137</b>, <code>OOMKilled=true</code>, and no error in the logs.</span>
                : <span>The child was killed after <b>{out.loaded} MB</b> (return code <b>-9</b>). The container is still <b>running</b>, yet <code>OOMKilled=true</code>.</span>
            ) : <span>Import done: <b>{out.loaded} MB</b> loaded{cfg.limit === null ? ', with no limit at all: it could have taken the whole host' : ''}.</span>}
          </div>
          <pre className="mem-log">{out.log.join('\n')}</pre>
        </div>

        {rec && <Recorded title={`Recording: ${rec}`} env={ENV} text={file(rec)} />}

        {lens === 'production' && (
          <div className="canvas internals">
            <p><b>docker stats does not show page cache.</b> A container that wrote a 200 MB file sits at its 64 MB limit in the cgroup's own counter, yet docker stats shows under 3 MiB and nothing is killed: file cache can be dropped.</p>
            <Recorded title="Page cache: counted, reclaimable" env={ENV} text={file('03-page-cache')} />
          </div>
        )}

        {lens === 'internals' && (
          <div className="canvas internals">
            <p><b>What the app can see.</b> <code>/proc/meminfo</code> inside the container is the host's. A runtime that sizes its heap or worker pool from "total memory" sizes it for the host, not for the limit. The limit is in the cgroup.</p>
            <Recorded title="Host memory vs the container's limit" env={ENV} text={file('04-what-app-sees')} />
          </div>
        )}
      </div>
    </section>
  )
}
