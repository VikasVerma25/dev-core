import { useState } from 'react'
import { LensSwitch, type LensId } from '../../../../src/engine/Lens'
import { Player } from '../../../../src/engine/Player'
import { Recorded } from '../../../../src/engine/Recorded'
import { stop, type StopConfig } from './model'
import './stop.css'

const raw = import.meta.glob('../../recorded/pid1/0*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const RECORDED: [string, Omit<StopConfig, 'timeout'>][] = [
  ['01-exec-nohandler', { form: 'exec', base: 'debian', handler: false, init: false }],
  ['02-exec-nohandler-init', { form: 'exec', base: 'debian', handler: false, init: true }],
  ['03-exec-handler', { form: 'exec', base: 'debian', handler: true, init: false }],
  ['04-shell-debian-handler', { form: 'shell', base: 'debian', handler: true, init: false }],
  ['05-shell-alpine-handler', { form: 'shell', base: 'alpine', handler: true, init: false }],
  ['06-exec-handler-init', { form: 'exec', base: 'debian', handler: true, init: true }],
  ['07-shell-debian-handler-init', { form: 'shell', base: 'debian', handler: true, init: true }],
]
const recordingFor = (c: StopConfig) =>
  c.timeout === 10 ? RECORDED.find(([, r]) => r.form === c.form && r.base === c.base && r.handler === c.handler && r.init === c.init)?.[0] : undefined

export function StopLab({ config, onConfig, locked, lens, onLens }: {
  config: StopConfig
  onConfig: (c: StopConfig) => void
  locked: boolean
  lens: LensId
  onLens: (l: LensId) => void
}) {
  const [frame, setFrame] = useState(0)
  const [replicas, setReplicas] = useState(6)
  const out = stop(config)
  const rec = recordingFor(config)
  const set = (patch: Partial<StopConfig>) => { setFrame(0); onConfig({ ...config, ...patch }) }
  const shown = out.events.slice(0, frame + 1)
  const done = frame >= out.events.length - 1
  const cmd = config.form === 'exec' ? 'CMD ["python", "app.py"]' : 'CMD python app.py'
  const image = config.base === 'debian' ? 'python:3.12-slim' : 'python:3.12-alpine'

  return (
    <section className="panel lab stoplab" aria-label="Stop lab" data-locked={locked || undefined}>
      <header className="lab-head">
        <h2>Stop lab</h2>
        <span className={`badge ${rec ? 'recorded' : 'simulated'}`} title={rec ? 'This exact case was recorded on Docker 29.10.2' : 'Derived from the same rules as the recorded cases'}>
          {rec ? 'Matches a recording' : 'Simulated'}
        </span>
        <LensSwitch value={lens} onChange={onLens} />
      </header>

      <div className="lab-body" inert={locked || undefined}>
        <div className="stop-controls">
          <fieldset>
            <legend>Base image</legend>
            {(['debian', 'alpine'] as const).map((b) => (
              <button key={b} type="button" className="clay-btn" aria-pressed={config.base === b} onClick={() => set({ base: b })}>
                {b === 'debian' ? 'python:3.12-slim (Debian)' : 'python:3.12-alpine'}
              </button>
            ))}
          </fieldset>
          <fieldset>
            <legend>CMD form</legend>
            <button type="button" className="clay-btn" aria-pressed={config.form === 'exec'} onClick={() => set({ form: 'exec' })}>exec form</button>
            <button type="button" className="clay-btn" aria-pressed={config.form === 'shell'} onClick={() => set({ form: 'shell' })}>shell form</button>
          </fieldset>
          <fieldset>
            <legend>App and runtime</legend>
            <button type="button" className="clay-btn" aria-pressed={config.handler} onClick={() => set({ handler: !config.handler })}>App handles SIGTERM</button>
            <button type="button" className="clay-btn" aria-pressed={config.init} onClick={() => set({ init: !config.init })}>--init</button>
          </fieldset>
          <label className="stop-timeout">
            Stop timeout <b>{config.timeout} s</b>
            <input type="range" min={1} max={30} value={config.timeout} onChange={(e) => set({ timeout: Number(e.target.value) })} />
          </label>
        </div>

        <div className="canvas stop-setup">
          <code>FROM {image}</code>
          <code>{cmd}</code>
          <code className="muted">$ docker run -d{config.init ? ' --init' : ''} --name worker tally-worker</code>
          <code className="muted">$ docker stop{config.timeout !== 10 ? ` -t ${config.timeout}` : ''} worker</code>
        </div>

        <div className="canvas">
          <div className="file-title">Processes inside the container</div>
          <ol className="ptree">
            {out.tree.map((p, i) => (
              <li key={p} style={{ marginLeft: `${i * 1.2}rem` }} data-pid1={i === 0 || undefined}>
                <span className="pid">PID {i + 1}</span> <code>{p}</code>
              </li>
            ))}
          </ol>
        </div>

        <div className="canvas">
          <div className="timeline" aria-hidden>
            <div className="tl-bar" />
            {shown.map((e, i) => (
              <span key={i} className="tl-mark" data-tone={e.tone} style={{ left: `${(e.t / Math.max(config.timeout, 1)) * 100}%` }} />
            ))}
            <span className="tl-label start">0 s</span>
            <span className="tl-label end">{config.timeout} s</span>
          </div>
          <ol className="events">
            {shown.map((e, i) => (
              <li key={i} data-tone={e.tone}><b>{e.t} s</b> {e.text}</li>
            ))}
          </ol>
          <Player count={out.events.length} index={frame} onIndex={setFrame} label="docker stop" interval={1100} />
        </div>

        {done && (
          <div className="stop-result" data-ok={out.graceful || undefined} role="status">
            <i className="ct-glyph" aria-hidden="true" />
            <span><b>{out.seconds} s</b> to stop</span>
            <span>exit code <b>{out.exitCode}</b></span>
            <span>{out.graceful ? 'Shutdown code ran' : 'Shutdown code never ran'}</span>
          </div>
        )}

        {lens === 'production' && (
          <div className="canvas">
            <div className="file-title">Rolling deploy · simulated arithmetic</div>
            <label className="stop-timeout">
              Replicas replaced one at a time <b>{replicas}</b>
              <input type="range" min={1} max={30} value={replicas} onChange={(e) => setReplicas(Number(e.target.value))} />
            </label>
            <p>
              Time spent just stopping old containers: <b>{replicas * out.seconds} s</b>.{' '}
              {out.graceful ? 'Each one finished its work first.' : `${replicas} times, work in progress was cut off.`}
            </p>
          </div>
        )}

        {lens === 'internals' && (
          <div className="canvas internals">
            <p><b>Kernel rule:</b> inside a PID namespace, PID 1 gets no default action for signals it has not installed a handler for. Unhandled SIGTERM is simply dropped. SIGKILL from outside still works.</p>
            <p><b>Shell form:</b> Docker runs <code>/bin/sh -c "python app.py"</code>. Debian's dash is patched to stay running as the parent; busybox sh (Alpine) replaces itself with the command.</p>
            <p><b>--init:</b> docker-init becomes PID 1 and forwards signals to its <i>direct</i> child only. If that child is <code>sh</code>, the app behind it never hears SIGTERM.</p>
          </div>
        )}

        {rec && done && <Recorded title={`Recording: ${rec}`} env="Docker 29.10.2 · 2026-12-18" text={raw[`../../recorded/pid1/${rec}.txt`]} />}
      </div>
    </section>
  )
}
