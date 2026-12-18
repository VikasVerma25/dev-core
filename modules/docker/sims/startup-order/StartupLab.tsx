import { LensSwitch, type LensId } from '../../../../src/engine/Lens'
import { Recorded } from '../../../../src/engine/Recorded'
import { run, WAITS, type Wait } from './model'
import '../packet-path/packet.css'

const raw = import.meta.glob('../../recorded/compose-startup/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const file = (n: string) => raw[`../../recorded/compose-startup/${n}.txt`]
const ENV = 'Docker 29.10.2 · Compose v5.8.1 · postgres:17-alpine · 2026-12-18'

export function StartupLab({ wait, onChange, locked, lens, onLens }: {
  wait: Wait
  onChange: (w: Wait) => void
  locked: boolean
  lens: LensId
  onLens: (l: LensId) => void
}) {
  const o = run(wait)
  return (
    <section className="panel lab startuplab" aria-label="Startup order lab" data-locked={locked || undefined}>
      <header className="lab-head">
        <h2>docker compose up: does the API survive?</h2>
        <span className="badge recorded" title="Each setup was recorded with Compose v5.8.1">Matches a recording</span>
        <LensSwitch value={lens} onChange={onLens} />
      </header>

      <div className="lab-body" inert={locked || undefined}>
        <fieldset className="pk-controls">
          <legend>The api service has</legend>
          {(Object.keys(WAITS) as Wait[]).map((w) => (
            <button key={w} type="button" className="clay-btn" aria-pressed={wait === w} onClick={() => onChange(w)}>{WAITS[w].label}</button>
          ))}
        </fieldset>

        <div className="canvas">
          <pre><code>{`api:\n  ${WAITS[wait].yaml.split('\n').join('\n  ')}`}</code></pre>
          <div className="file-title">api output</div>
          <pre><code>{o.apiLog.join('\n')}</code></pre>
          <p className="pk-why" role="status" data-ok={(o.apiExit === 0 && o.restarts === 0) || undefined}>
            exit {o.apiExit}, restarts {o.restarts}. {o.why}
          </p>
        </div>

        <Recorded title={`Recording: ${WAITS[wait].file}`} env={ENV} text={file(WAITS[wait].file)} />

        {lens === 'production' && (
          <div className="canvas internals">
            <p><b>Use both.</b> <code>service_healthy</code> makes <code>up</code> start things in a sensible order. It does nothing when the database restarts later, or on platforms that do not read Compose's <code>depends_on</code>. The app itself should retry its connection with a back-off and report itself unready until it succeeds.</p>
          </div>
        )}

        {lens === 'internals' && (
          <div className="canvas internals">
            <p><b>Health is a state machine.</b> A container with a health check starts as <code>starting</code>, becomes <code>healthy</code> when a check passes, and <code>unhealthy</code> after <code>retries</code> failures in a row. Compose reads that state for <code>service_healthy</code>. Recorded: three checks at a 1 s interval before db was healthy and api was started.</p>
          </div>
        )}
      </div>
    </section>
  )
}
