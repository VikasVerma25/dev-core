import { LensSwitch, type LensId } from '../../../../src/engine/Lens'
import { Recorded } from '../../../../src/engine/Recorded'
import { CLIENTS, reach, type Bind, type Client, type Hop, type Publish } from './model'
import './packet.css'

const raw = import.meta.glob('../../recorded/ports/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const file = (n: string) => raw[`../../recorded/ports/${n}.txt`]
const ENV = 'Docker 29.10.2 · 2026-12-18'

export interface PacketCfg { publish: Publish; bind: Bind; client: Client }

const PUBLISH: Record<Publish, { label: string; flag: string }> = {
  none: { label: 'not published', flag: '' },
  all: { label: '-p 8000:8000', flag: '-p 8000:8000 ' },
  loopback: { label: '-p 127.0.0.1:8000:8000', flag: '-p 127.0.0.1:8000:8000 ' },
  random: { label: 'EXPOSE + -P', flag: '--expose 8000 -P ' },
}
const HOPS: Hop[] = ['client', 'host port', 'bridge', 'container eth0', 'app socket']

const recordingFor = ({ publish: p, bind: b, client: c }: PacketCfg) => {
  if (b === 'loopback') return p === 'all' && c === 'host-localhost' ? '03-listens-on-loopback' : undefined
  if (p === 'none' && (c === 'host-localhost' || c === 'host-container-ip')) return '01-not-published'
  if (p === 'all' && c === 'host-localhost') return '02-published'
  if (p === 'random' && c === 'host-localhost') return '04-expose'
  if (p === 'loopback' && (c === 'host-localhost' || c === 'host-network-ip')) return '05-loopback-only'
  if (p === 'all' && (c === 'container-localhost' || c === 'container-host-gateway')) return '06-localhost-inside'
}

export function PacketLab({ cfg, onChange, locked, lens, onLens }: {
  cfg: PacketCfg
  onChange: (c: PacketCfg) => void
  locked: boolean
  lens: LensId
  onLens: (l: LensId) => void
}) {
  const r = reach(cfg.publish, cfg.bind, cfg.client)
  const rec = recordingFor(cfg)
  const set = (p: Partial<PacketCfg>) => onChange({ ...cfg, ...p })
  // a request to the container's IP skips the host port; one from localhost inside a container never leaves it
  const path = HOPS.filter((h) => !(cfg.client === 'host-container-ip' && h === 'host port'))
  const stop = r.stoppedAt ? path.indexOf(r.stoppedAt) : path.length

  return (
    <section className="panel lab packetlab" aria-label="Packet path lab" data-locked={locked || undefined}>
      <header className="lab-head">
        <h2>Packet path</h2>
        <span className={`badge ${rec ? 'recorded' : 'simulated'}`} title={rec ? 'This request was recorded on Docker 29.10.2' : 'Follows the documented rules; not recorded'}>
          {rec ? 'Matches a recording' : 'Simulated'}
        </span>
        <LensSwitch value={lens} onChange={onLens} />
      </header>

      <div className="lab-body" inert={locked || undefined}>
        <fieldset className="pk-controls">
          <legend>Publishing</legend>
          {(Object.keys(PUBLISH) as Publish[]).map((p) => <button key={p} type="button" className="clay-btn" aria-pressed={cfg.publish === p} onClick={() => set({ publish: p })}>{PUBLISH[p].label}</button>)}
        </fieldset>
        <fieldset className="pk-controls">
          <legend>Inside the container, the app listens on</legend>
          <button type="button" className="clay-btn" aria-pressed={cfg.bind === 'any'} onClick={() => set({ bind: 'any' })}>0.0.0.0:8000 (all addresses)</button>
          <button type="button" className="clay-btn" aria-pressed={cfg.bind === 'loopback'} onClick={() => set({ bind: 'loopback' })}>127.0.0.1:8000 (Flask's app.run() default)</button>
        </fieldset>
        <fieldset className="pk-controls">
          <legend>Who sends the request</legend>
          {(Object.keys(CLIENTS) as Client[]).map((c) => <button key={c} type="button" className="clay-btn" aria-pressed={cfg.client === c} onClick={() => set({ client: c })}>{CLIENTS[c]}</button>)}
        </fieldset>

        <div className="canvas">
          <code>$ docker run -d {PUBLISH[cfg.publish].flag}tally</code>
          <ol className="pk-path">
            {path.map((h, i) => (
              <li key={h} data-ok={i < stop || undefined} data-stop={i === stop || undefined}>
                {h}{i === stop && <b> ✕ {r.error}</b>}
              </li>
            ))}
          </ol>
          <p className="pk-why" role="status" data-ok={r.ok || undefined}>{r.ok ? <b>{'{"status":"ok"}'} </b> : null}{r.why}</p>
        </div>

        {rec && <Recorded title={`Recording: ${rec}`} env={ENV} text={file(rec)} />}

        {lens === 'production' && (
          <div className="canvas internals">
            <p><b>Published means public.</b> Without an address, <code>-p</code> publishes on all host addresses (0.0.0.0 and [::]): reachable from any machine that can reach the host. For a database or an admin port, publish on <code>127.0.0.1</code>, or don't publish and use a network (next unit).</p>
            <p>Before Docker 28.0, hosts on the same network segment could still reach ports published to localhost.</p>
          </div>
        )}

        {lens === 'internals' && (
          <div className="canvas internals">
            <p><b>Who listens on the host port:</b> with the default userland proxy, a <code>docker-proxy</code> process holds the host port and forwards to the container's bridge address; NAT rules do the same for traffic from other machines. Either way the packet arrives at the container's <code>eth0</code>, so an app listening only on <code>127.0.0.1</code> inside never accepts it.</p>
            <Recorded title="The host port is held by docker-proxy" env={ENV} text={file('02-published')} />
          </div>
        )}
      </div>
    </section>
  )
}
