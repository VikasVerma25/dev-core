import { LensSwitch, type LensId } from '../../../../src/engine/Lens'
import { Recorded } from '../../../../src/engine/Recorded'
import { leaks, METHODS, PLACES, type Method, type Place } from './model'
import '../packet-path/packet.css'
import './secret.css'

const raw = import.meta.glob('../../recorded/secrets/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const file = (n: string) => raw[`../../recorded/secrets/${n}.txt`]
const ENV = 'Docker 29.10.2 · buildx 0.39.1 · 2026-12-18'
const REC: Record<Method, string> = { arg: '01-build-arg', 'copy-rm': '02-copy-then-rm', env: '03-env', 'secret-mount': '04-secret-mount' }

export function SecretLab({ method, onChange, locked, lens, onLens }: {
  method: Method
  onChange: (m: Method) => void
  locked: boolean
  lens: LensId
  onLens: (l: LensId) => void
}) {
  const found = leaks(method)
  const m = METHODS[method]

  return (
    <section className="panel lab secretlab" aria-label="Secret leak lab" data-locked={locked || undefined}>
      <header className="lab-head">
        <h2>Where did the token go?</h2>
        <span className="badge recorded" title="Each method was recorded with a fake token">Matches a recording</span>
        <LensSwitch value={lens} onChange={onLens} />
      </header>

      <div className="lab-body" inert={locked || undefined}>
        <fieldset className="pk-controls">
          <legend>The build needs API_TOKEN. It is passed with</legend>
          {(Object.keys(METHODS) as Method[]).map((k) => (
            <button key={k} type="button" className="clay-btn" aria-pressed={method === k} onClick={() => onChange(k)}>{METHODS[k].label}</button>
          ))}
        </fieldset>

        <div className="canvas">
          <div className="file-title">Dockerfile (after FROM alpine:3.21){m.flags && <> · docker build {m.flags}</>}</div>
          <pre className="sec-file">{m.dockerfile}</pre>
          <div className="file-title">Anyone who can pull the image searches it</div>
          <ul className="sec-places">
            {(Object.keys(PLACES) as Place[]).map((p) => (
              <li key={p} data-leak={found.includes(p) || undefined}>
                <b>{PLACES[p].label}</b> <code>{PLACES[p].cmd}</code>: {found.includes(p) ? 'token found' : 'not found'}
              </li>
            ))}
          </ul>
          <p className="pk-why" role="status" data-ok={found.length === 0 || undefined}>
            {found.length === 0
              ? 'The secret was mounted as a file for that one RUN step only. It is in no layer, no history line and no config.'
              : found.map((p) => PLACES[p].why).join(' ')}
          </p>
        </div>

        <Recorded title={`Recording: ${REC[method]} (fake token)`} env={ENV} text={file(REC[method])} />

        {lens === 'production' && (
          <div className="canvas internals">
            <p><b>If a secret was ever baked in, rotate it.</b> Rebuilding without it does not help: older image versions, registry copies and pulled caches keep it. Then fix the build with a secret mount and turn on the build check that warns about secret-like ARG/ENV names (SecretsUsedInArgOrEnv).</p>
            <p>Runtime secrets (database passwords) do not belong in the image at all: inject them when the container starts (environment from a secret store, or mounted files).</p>
          </div>
        )}

        {lens === 'internals' && (
          <div className="canvas internals">
            <p><b>Why rm doesn't help:</b> each step is a layer. Deleting a file in a later layer only adds a "whiteout" marker on top, so the merged view hides it, while the earlier layer still contains the bytes and ships with the image.</p>
            <Recorded title="Copied in, then deleted" env={ENV} text={file('02-copy-then-rm')} />
          </div>
        )}
      </div>
    </section>
  )
}
