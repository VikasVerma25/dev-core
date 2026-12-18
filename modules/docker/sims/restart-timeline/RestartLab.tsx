import { LensSwitch, type LensId } from '../../../../src/engine/Lens'
import { Recorded } from '../../../../src/engine/Recorded'
import { APPS, simulate, type Behaviour, type Policy } from './model'
import './restart.css'

const raw = import.meta.glob('../../recorded/restarts/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const file = (n: string) => raw[`../../recorded/restarts/${n}.txt`]
const ENV = 'Docker 29.10.2 · 2026-12-18'
const HORIZON = 30 // the recordings were read 30 s into the loop

const POLICIES: Policy[] = ['no', 'on-failure', 'on-failure:3', 'always', 'unless-stopped']

const recordingFor = (p: Policy, b: Behaviour, stop: boolean) => {
  if (stop) return undefined
  if (p === 'always' && b === 'crash') return ['03-loop-events', '04-loop-logs']
  if ((p === 'on-failure:3' && b === 'crash') || (p === 'on-failure' && b === 'done')) return ['06-on-failure']
  if (p === 'no' && b === 'crash') return ['01-exit-codes']
}

export function RestartLab({ policy, behaviour, stop, onChange, locked, lens, onLens }: {
  policy: Policy
  behaviour: Behaviour
  stop: boolean
  onChange: (c: { policy: Policy; behaviour: Behaviour; stop: boolean }) => void
  locked: boolean
  lens: LensId
  onLens: (l: LensId) => void
}) {
  const out = simulate(policy, APPS[behaviour].app, HORIZON, stop ? 20 : undefined)
  const rec = recordingFor(policy, behaviour, stop)
  const set = (patch: Partial<{ policy: Policy; behaviour: Behaviour; stop: boolean }>) => onChange({ policy, behaviour, stop, ...patch })
  // a start is always followed by its die/stop event, or by nothing if still running at the horizon
  const runs = out.events.flatMap((e, i) => (e.kind === 'start' ? [{ from: e.t, to: out.events[i + 1]?.t ?? HORIZON, i }] : []))

  return (
    <section className="panel lab restartlab" aria-label="Restart lab" data-locked={locked || undefined}>
      <header className="lab-head">
        <h2>Restart lab</h2>
        <span className={`badge ${rec ? 'recorded' : 'simulated'}`} title={rec ? 'This case was recorded on Docker 29.10.2' : 'Simulated from the documented rules and the recorded backoff'}>
          {rec ? 'Matches a recording' : 'Simulated'}
        </span>
        <LensSwitch value={lens} onChange={onLens} />
      </header>

      <div className="lab-body" inert={locked || undefined}>
        <fieldset className="rs-controls">
          <legend>--restart</legend>
          {POLICIES.map((p) => <button key={p} type="button" className="clay-btn" aria-pressed={policy === p} onClick={() => set({ policy: p })}>{p}</button>)}
        </fieldset>
        <fieldset className="rs-controls">
          <legend>The worker</legend>
          {(Object.keys(APPS) as Behaviour[]).map((b) => <button key={b} type="button" className="clay-btn" aria-pressed={behaviour === b} onClick={() => set({ behaviour: b })}>{APPS[b].label}</button>)}
          <button type="button" className="clay-btn" aria-pressed={stop} onClick={() => set({ stop: !stop })}>docker stop at 20 s</button>
        </fieldset>

        <div className="canvas">
          <div className="file-title">First {HORIZON} seconds</div>
          <div className="rs-track" role="img" aria-label={`${runs.length} runs, ${out.restartCount} restarts`}>
            {runs.map((r) => (
              <span key={r.i} className="rs-run" style={{ left: `${(r.from / HORIZON) * 100}%`, width: `max(3px, ${((r.to - r.from) / HORIZON) * 100}%)` }} />
            ))}
            {stop && <span className="rs-stop" style={{ left: `${(20 / HORIZON) * 100}%` }} title="docker stop" />}
          </div>
          <div className="rs-axis"><span>0 s</span><span>15 s</span><span>30 s</span></div>
          <div className="rs-result" role="status">
            <span>status <b>{out.status}</b></span>
            <span>RestartCount <b>{out.restartCount}</b></span>
            <span>runs <b>{runs.length}</b></span>
          </div>
          <ol className="rs-delays">
            {out.events.filter((e) => e.delay).slice(0, 10).map((e, i) => (
              <li key={i}>restart {i + 1}: waited <b>{e.delay! < 1 ? `${Math.round(e.delay! * 1000)} ms` : `${e.delay} s`}</b></li>
            ))}
          </ol>
        </div>

        {lens === 'production' && (
          <div className="canvas internals">
            <p><b>A health check is a report, not a fix.</b> With Docker Engine alone, a failing health check marks the container <i>unhealthy</i> and nothing else happens, even under <code>--restart always</code>. Something else has to act on it: an orchestrator, or your monitoring.</p>
            <Recorded title="A container that fails every health check" env={ENV} text={file('08-unhealthy')} />
          </div>
        )}

        {lens === 'internals' && (
          <div className="canvas internals">
            <p><b>Backoff:</b> the delay before each restart starts at 100 ms and doubles. Recorded gaps: 0.1, 0.2, 0.3, 0.7, 1.6, 3.2, 6.4, 12.8 s. The reference gives a cap of 1 minute.</p>
            <p><b>Reset:</b> a container counts as started successfully once it has been up for at least 10 seconds; after that, the delay starts again from 100 ms. Pick "Works 15 s, then crashes" to see it.</p>
            <p><b>RestartCount</b> goes up when Docker schedules a restart, so during the wait it already includes the next attempt.</p>
          </div>
        )}

        {rec?.map((n) => <Recorded key={n} title={`Recording: ${n}`} env={ENV} text={file(n)} />)}
      </div>
    </section>
  )
}
