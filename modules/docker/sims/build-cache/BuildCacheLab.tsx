import { LensSwitch, type LensId } from '../../../../src/engine/Lens'
import { Recorded } from '../../../../src/engine/Recorded'
import type { Instruction, Reason, StepResult } from './model'
import './lab.css'

export interface Row extends Instruction {
  enabled: boolean
}

export interface BuildRecord {
  n: number
  trigger: string
  results: StepResult[]
  work: number // seconds, from recorded step times
  recording?: { title: string; text: string } // the real build of this exact scenario, if we ran it
}

const CHANGES: Record<string, string> = {
  'app.py': 'Edit app.py (source)',
  'requirements.txt': 'Edit requirements.txt (dependencies)',
  '.git/': 'New commit (.git/)',
  base: 'Base image updated upstream',
}

const REASON: Record<Reason, string> = {
  'cache-hit': 'Same layer below, same instruction, same files → reused',
  'first-time': 'Nothing cached for this step yet',
  'files-changed': 'Copied files changed',
  'parent-changed': 'The layer below changed, so this one cannot be reused',
  'text-changed': 'A different instruction ran here last time',
  'base-changed': 'The base image tag now points to a different image',
}

// Short stable hash so learners can see keys change without reading the full chain.
const short = (s: string) => {
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0
  return h.toString(16).padStart(8, '0')
}

export function BuildCacheLab(p: {
  rows: Row[]
  pending: string[]
  ignoreGit: boolean
  last: BuildRecord | null
  history: BuildRecord[]
  frame: number
  lens: LensId
  locked: boolean
  warning: string | null
  onLens: (l: LensId) => void
  onMove: (i: number, d: -1 | 1) => void
  onToggle: (i: number) => void
  onEdit: (file: string) => void
  onIgnoreGit: () => void
  onBuild: () => void
  onFreshRunner: () => void
}) {
  const byId = new Map(p.last?.results.map((r, i) => [r.id, { r, i }]))
  const maxWork = Math.max(1, ...p.history.map((h) => h.work))
  const enabled = p.rows.filter((r) => r.enabled)
  const shown = (id: string) => {
    const hit = byId.get(id)
    return hit && hit.i < p.frame ? hit.r : null
  }

  return (
    <section className="panel lab" aria-label="Build cache lab" data-locked={p.locked || undefined}>
      <header className="lab-head">
        <h2>Build cache lab</h2>
        <span className="badge simulated" title="A model of Docker's documented cache rules, not a real build">
          Simulated
        </span>
        <LensSwitch value={p.lens} onChange={p.onLens} />
      </header>

      <div className="lab-body" inert={p.locked || undefined}>
        <div className="canvas dockerfile" role="list" aria-label="Dockerfile">
          <div className="file-title">Dockerfile</div>
          {p.rows.map((row, i) => {
            const res = row.enabled ? shown(row.id) : null
            return (
              <div key={row.id} role="listitem" className="df-row" data-off={!row.enabled || undefined} data-status={res ? (res.cached ? 'hit' : 'miss') : undefined}>
                <input type="checkbox" checked={row.enabled} onChange={() => p.onToggle(i)} aria-label={`Include ${row.text}`} />
                <code>{row.text}</code>
                <span className="df-move">
                  <button type="button" className="clay-btn tiny" onClick={() => p.onMove(i, -1)} disabled={i === 0} aria-label={`Move ${row.text} up`}>↑</button>
                  <button type="button" className="clay-btn tiny" onClick={() => p.onMove(i, 1)} disabled={i === p.rows.length - 1} aria-label={`Move ${row.text} down`}>↓</button>
                </span>
                {row.kind === 'CMD' && row.enabled && p.last && (
                  <span className="df-status"><small>Settings only: recorded in the image config, not a build step</small></span>
                )}
                {res && (
                  <span className="df-status">
                    <b>{res.cached ? 'CACHED' : 'REBUILT'}</b>
                    {p.lens !== 'production' && (
                      <small>
                        {REASON[res.reason]}
                        {res.changedFiles.length > 0 && `: ${res.changedFiles.join(', ')}`}
                      </small>
                    )}
                    {p.lens === 'internals' && <small className="key">key {short(res.key)}</small>}
                    <span className="df-cost">{(res.cached ? 0 : row.cost).toFixed(1)} s</span>
                  </span>
                )}
              </div>
            )
          })}
        </div>

        <div className="lab-controls">
          <div className="ctl-group" role="group" aria-label="Change files since last build">
            <span className="ctl-label">Change since last build</span>
            {Object.entries(CHANGES).map(([f, label]) => (
              <button key={f} type="button" className="clay-btn" aria-pressed={p.pending.includes(f)} onClick={() => p.onEdit(f)}>
                {label}
              </button>
            ))}
          </div>
          <div className="ctl-group">
            <button type="button" className="clay-btn" aria-pressed={p.ignoreGit} onClick={p.onIgnoreGit}>
              .dockerignore: <code>.git/</code> {p.ignoreGit ? 'on' : 'off'}
            </button>
            <button type="button" className="clay-btn" onClick={p.onFreshRunner} title="Empty the build cache, like a brand-new CI machine">
              <svg className="icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 1.5L3.5 9H8l-1 5.5L12.5 7H8z" /></svg>
              Fresh CI runner
            </button>
            <button type="button" className="clay-btn primary" onClick={p.onBuild} disabled={!enabled.length || !!p.warning}>
              <svg className="icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 3l9 5-9 5z" /></svg>
              docker build
            </button>
          </div>
        </div>

        {p.warning && <p className="lab-warning" role="alert">{p.warning}</p>}

        {p.lens === 'production' && (
          <div className="canvas history" aria-label="Build history">
            <div className="file-title">Build history · seconds of work, using step times recorded for this small app</div>
            {p.history.map((h) => (
              <div key={h.n} className="hist-row">
                <span>#{h.n}</span>
                <span className="hist-trigger">{h.trigger}</span>
                <span className="hist-bar" style={{ width: `${(h.work / maxWork) * 100}%` }} />
                <span>{h.work.toFixed(1)} s · {h.results.filter((r) => !r.cached).length}/{h.results.length} rebuilt</span>
              </div>
            ))}
          </div>
        )}

        {p.lens === 'internals' && p.last && (
          <div className="canvas layers" aria-label="Layer stack and cache keys">
            <div className="file-title">Layer stack · each key combines the parent key, the instruction, and checksums of copied files (or the base digest)</div>
            <ol className="stack" reversed>
              {[...p.last.results].reverse().map((r) => {
                const row = p.rows.find((x) => x.id === r.id)!
                const visible = byId.get(r.id)!.i < p.frame
                return (
                  <li key={r.id} className="layer" data-status={visible ? (r.cached ? 'hit' : 'miss') : undefined}>
                    <code>{row.text}</code>
                    <small>{short(r.key)}</small>
                  </li>
                )
              })}
            </ol>
          </div>
        )}

        {p.last?.recording && p.frame >= p.last.results.length && (
          <Recorded title={`The real build of this scenario: ${p.last.recording.title}`} env="Docker 29.10.2 · BuildKit · 2026-12-18" text={p.last.recording.text} />
        )}

        <details className="sim-limits">
          <summary>How this simulation differs from real Docker</summary>
          <ul>
            <li>It models one build stage. In a multi-stage build, stages that don't depend on the changed one can stay cached.</li>
            <li>Files have version numbers; real Docker checksums file contents and metadata such as permissions (not modification times).</li>
            <li>The base image is a single version number standing in for the digest the tag resolves to.</li>
            <li><code>.dockerignore</code> is modelled only for <code>.git/</code>. No <code>--no-cache</code>, <code>--pull</code>, cache mounts or remote caches.</li>
            <li>Step times are those recorded for Tally's two small dependencies; real projects install far more.</li>
            <li>Every rule shown here was checked against six real builds (tests in <code>model.test.ts</code>).</li>
          </ul>
        </details>
      </div>

      <p className="sr-only" aria-live="polite">
        {p.last && p.frame >= p.last.results.length
          ? `Build ${p.last.n} finished: ${p.last.results.filter((r) => !r.cached).length} of ${p.last.results.length} steps rebuilt.`
          : ''}
      </p>
    </section>
  )
}
