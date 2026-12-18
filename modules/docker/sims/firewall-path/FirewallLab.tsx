import { LensSwitch, type LensId } from '../../../../src/engine/Lens'
import { Recorded } from '../../../../src/engine/Recorded'
import { check, RULES, type Client, type Publish, type Rule } from './model'
import '../packet-path/packet.css'

const raw = import.meta.glob('../../recorded/firewall/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const file = (n: string) => raw[`../../recorded/firewall/${n}.txt`]
const ENV = 'Docker 29.10.2 · iptables 1.8.13 (nf_tables) · 2026-12-18'

export interface FirewallCfg { publish: Publish; rule: Rule; client: Client }

const PUBLISH: Record<Publish, string> = { all: '-p 5432:8000', loopback: '-p 127.0.0.1:5432:8000', none: 'no -p (private network)' }
const CLIENTS: Record<Client, string> = { remote: 'another machine → <host-ip>:5432', 'same-network': 'the API, on the same network → db:8000' }

const recordingFor = ({ publish: p, rule: r, client: c }: FirewallCfg) => {
  if (c === 'same-network') return p === 'none' ? '05-private-network' : undefined
  if (p === 'all') return { none: '01-published', input: '02-input-rule', 'user-port': '03-docker-user', 'user-orig': '03-docker-user' }[r]
  if (r === 'none') return p === 'loopback' ? '04-loopback' : '05-private-network'
}

export function FirewallLab({ cfg, onChange, locked, lens, onLens }: {
  cfg: FirewallCfg
  onChange: (c: FirewallCfg) => void
  locked: boolean
  lens: LensId
  onLens: (l: LensId) => void
}) {
  const r = check(cfg.publish, cfg.rule, cfg.client)
  const rec = recordingFor(cfg)
  const set = (p: Partial<FirewallCfg>) => onChange({ ...cfg, ...p })

  return (
    <section className="panel lab fwlab" aria-label="Firewall lab" data-locked={locked || undefined}>
      <header className="lab-head">
        <h2>Is the database exposed?</h2>
        <span className={`badge ${rec ? 'recorded' : 'simulated'}`} title={rec ? 'This case was recorded on Docker 29.10.2' : 'Follows the documented rules; not recorded'}>
          {rec ? 'Matches a recording' : 'Simulated'}
        </span>
        <LensSwitch value={lens} onChange={onLens} />
      </header>

      <div className="lab-body" inert={locked || undefined}>
        <fieldset className="pk-controls">
          <legend>The database container</legend>
          {(Object.keys(PUBLISH) as Publish[]).map((p) => <button key={p} type="button" className="clay-btn" aria-pressed={cfg.publish === p} onClick={() => set({ publish: p })}>{PUBLISH[p]}</button>)}
        </fieldset>
        <fieldset className="pk-controls">
          <legend>Host firewall rule</legend>
          {(Object.keys(RULES) as Rule[]).map((k) => <button key={k} type="button" className="clay-btn" aria-pressed={cfg.rule === k} onClick={() => set({ rule: k })}>{RULES[k].label}</button>)}
        </fieldset>
        <fieldset className="pk-controls">
          <legend>Who connects</legend>
          {(Object.keys(CLIENTS) as Client[]).map((c) => <button key={c} type="button" className="clay-btn" aria-pressed={cfg.client === c} onClick={() => set({ client: c })}>{CLIENTS[c]}</button>)}
        </fieldset>

        <div className="canvas">
          {cfg.rule !== 'none' && <code>$ {RULES[cfg.rule].cmd}</code>}
          <ol className="pk-path">
            <li data-ok>client</li>
            {cfg.client === 'remote' && <li data-ok={cfg.publish === 'all' || undefined} data-stop={cfg.publish !== 'all' || undefined}>host port 5432</li>}
            {cfg.client === 'remote' && cfg.publish === 'all' && <li data-ok>nat: DNAT to db:8000</li>}
            {cfg.client === 'remote' && cfg.publish === 'all' && <li data-ok={r.ok || undefined} data-stop={!r.ok || undefined}>FORWARD → DOCKER-USER</li>}
            <li data-ok={r.ok || undefined}>db:8000</li>
          </ol>
          <p className="pk-why" role="status" data-ok={r.ok || undefined}>
            <b>{r.ok ? 'Connected. ' : `${r.error}. `}</b>{r.why}
          </p>
        </div>

        {rec && <Recorded title={`Recording: ${rec}`} env={ENV} text={file(rec)} />}

        {lens === 'production' && (
          <div className="canvas internals">
            <p><b>Order of preference:</b> don't publish internal services (a private network); if the host needs them, publish on <code>127.0.0.1</code>; if a port must be public but restricted, filter in <code>DOCKER-USER</code>. A ufw or firewalld rule alone is not enough for published ports.</p>
            <p>Check from <i>outside</i> the server (another machine, or a port scan you are allowed to run), not from the server itself.</p>
          </div>
        )}

        {lens === 'internals' && (
          <div className="canvas internals">
            <p><b>Why INPUT never sees it:</b> Docker routes container traffic in the <code>nat</code> table, rewriting the destination to the container before the INPUT chain that ufw uses. The packet is then forwarded, and the <code>FORWARD</code> chain jumps to <code>DOCKER-USER</code> first. By then the destination is the container's address and port, so match the original port with conntrack.</p>
            <Recorded title="Docker's rules for a published port" env={ENV} text={file('01-published')} />
          </div>
        )}
      </div>
    </section>
  )
}
