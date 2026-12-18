import { LensSwitch, type LensId } from '../../../../src/engine/Lens'
import { Recorded } from '../../../../src/engine/Recorded'
import { write, type Mount } from './model'
import '../packet-path/packet.css'

const raw = import.meta.glob('../../recorded/permissions/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const file = (n: string) => raw[`../../recorded/permissions/${n}.txt`]
const ENV = 'Docker 29.10.2 · 2026-12-18'

const recordingFor = (m: Mount) => {
  if (m.readOnly) return m.user === 0 && m.kind === 'bind' ? '06-read-only' : undefined
  if (m.kind === 'volume') return m.user === 1000 ? '05-volume-ownership' : undefined
  if (m.mode !== '755') return undefined
  if (m.ownerUid === 0 && m.user === 1000) return '01-denied'
  if ((m.ownerUid === 1000 && m.user === 1000) || (m.ownerUid === 0 && m.user === 0)) return '03-fixes'
}

export function PermsLab({ m, onChange, locked, lens, onLens }: {
  m: Mount
  onChange: (m: Mount) => void
  locked: boolean
  lens: LensId
  onLens: (l: LensId) => void
}) {
  const r = write(m)
  const rec = recordingFor(m)
  const set = (p: Partial<Mount>) => onChange({ ...m, ...p })
  const btn = (pressed: boolean, label: string, on: () => void, disabled = false) => (
    <button key={label} type="button" className="clay-btn" aria-pressed={pressed} onClick={on} disabled={disabled}>{label}</button>
  )
  const bind = m.kind === 'bind'

  return (
    <section className="panel lab permslab" aria-label="Mount permissions lab" data-locked={locked || undefined}>
      <header className="lab-head">
        <h2>Can the worker write?</h2>
        <span className={`badge ${rec ? 'recorded' : 'simulated'}`} title={rec ? 'This case was recorded on Docker 29.10.2' : 'Unix permission rules; not recorded'}>
          {rec ? 'Matches a recording' : 'Simulated'}
        </span>
        <LensSwitch value={lens} onChange={onLens} />
      </header>

      <div className="lab-body" inert={locked || undefined}>
        <fieldset className="pk-controls">
          <legend>Mounted at /data</legend>
          {btn(bind, 'bind mount: /srv/reports', () => set({ kind: 'bind' }))}
          {btn(!bind, 'new named volume', () => set({ kind: 'volume' }))}
          {btn(m.readOnly, ':ro', () => set({ readOnly: !m.readOnly }))}
        </fieldset>
        <fieldset className="pk-controls" disabled={!bind}>
          <legend>Host folder owner and mode</legend>
          {[0, 1000, 1001].map((u) => btn(m.ownerUid === u, `uid ${u}${u === 0 ? ' (root)' : ''}`, () => set({ ownerUid: u }), !bind))}
          {(['755', '775', '777'] as const).map((md) => btn(m.mode === md, md, () => set({ mode: md }), !bind))}
        </fieldset>
        <fieldset className="pk-controls">
          <legend>Container runs as</legend>
          {btn(m.user === 1000, 'USER worker (uid 1000)', () => set({ user: 1000 }))}
          {btn(m.user === 1001, '--user 1001', () => set({ user: 1001 }))}
          {btn(m.user === 0, '--user 0 (root)', () => set({ user: 0 }))}
        </fieldset>

        <div className="canvas">
          <code>$ docker run --rm {m.user !== 1000 ? `--user ${m.user} ` : ''}-v {bind ? '/srv/reports' : 'devcore-perm'}:/data{m.readOnly ? ':ro' : ''} worker touch /data/report.csv</code>
          <p className="pk-why" role="status" data-ok={r.ok || undefined}>
            <b>{r.ok ? 'Written. ' : `touch: /data/report.csv: ${r.error}. `}</b>{r.why}
          </p>
        </div>

        {rec && <Recorded title={`Recording: ${rec}`} env={ENV} text={file(rec)} />}

        {lens === 'production' && (
          <div className="canvas internals">
            <p><b>Pick one owner and make it explicit.</b> Fix the image's uid (e.g. 10001) and <code>chown</code> the host folder to that number when you provision the server, or use a named volume and let the image's directory set the owner. Avoid <code>chmod 777</code> and running as root to "make it work".</p>
            <Recorded title="Files written by a root container stay root-owned on the host" env={ENV} text={file('04-root-files')} />
          </div>
        )}

        {lens === 'internals' && (
          <div className="canvas internals">
            <p><b>Names are labels, numbers are identity.</b> The kernel stores and checks numeric uid/gid. The container's <code>/etc/passwd</code> maps 1000 to "worker"; the host's may map it to someone else, or nobody. Without user-namespace remapping, uid 0 in the container is uid 0 on the host's files.</p>
            <Recorded title="The same folder seen from inside" env={ENV} text={file('02-numbers')} />
          </div>
        )}
      </div>
    </section>
  )
}
