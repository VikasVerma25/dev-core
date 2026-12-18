import { LensSwitch, type LensId } from '../../../../src/engine/Lens'
import { Recorded } from '../../../../src/engine/Recorded'
import { NETS, resolve, type Address, type Net, type World } from './model'
import './dns.css'

const raw = import.meta.glob('../../recorded/dns/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const file = (n: string) => raw[`../../recorded/dns/${n}.txt`]
const ENV = 'Docker 29.10.2 · 2026-12-18'
const TARGET: Record<Address, string> = { name: 'db:8000', alias: 'postgres:8000', ip: '<db IP>:8000' }
const same = (a: Net[], b: Net[]) => a.length === b.length && a.every((n) => b.includes(n))

const recordingFor = (w: World) => {
  if (!w.dbRunning) return w.address !== 'ip' && w.clientNet !== 'bridge' ? '05-name-missing' : undefined
  if (same(w.dbNets, ['bridge']) && w.clientNet === 'bridge' && w.address !== 'alias') return '01-default-bridge'
  if (same(w.dbNets, ['devcore-net']) && w.clientNet === 'devcore-net' && w.address !== 'ip') return '02-user-network'
  if (w.clientNet === 'devcore-other' && w.dbNets.includes('devcore-net') && !w.dbNets.includes('bridge') && w.address !== 'alias') return '04-isolation'
}

export function DnsLab({ world, onChange, locked, lens, onLens }: {
  world: World
  onChange: (w: World) => void
  locked: boolean
  lens: LensId
  onLens: (l: LensId) => void
}) {
  const r = resolve(world)
  const rec = recordingFor(world)
  const set = (p: Partial<World>) => onChange({ ...world, ...p })
  const toggle = (n: Net) => set({ dbNets: world.dbNets.includes(n) ? world.dbNets.filter((x) => x !== n) : [...world.dbNets, n] })

  return (
    <section className="panel lab dnslab" aria-label="Service discovery lab" data-locked={locked || undefined}>
      <header className="lab-head">
        <h2>Who can reach db?</h2>
        <span className={`badge ${rec ? 'recorded' : 'simulated'}`} title={rec ? 'This case was recorded on Docker 29.10.2' : 'Follows the documented rules; not recorded'}>
          {rec ? 'Matches a recording' : 'Simulated'}
        </span>
        <LensSwitch value={lens} onChange={onLens} />
      </header>

      <div className="lab-body" inert={locked || undefined}>
        <fieldset className="dns-controls">
          <legend>db is attached to</legend>
          {NETS.map((n) => <button key={n} type="button" className="clay-btn" aria-pressed={world.dbNets.includes(n)} onClick={() => toggle(n)}>{n === 'bridge' ? 'bridge (default)' : n}</button>)}
          <button type="button" className="clay-btn" aria-pressed={!world.dbRunning} onClick={() => set({ dbRunning: !world.dbRunning })}>db not started yet</button>
        </fieldset>
        <fieldset className="dns-controls">
          <legend>The client runs on</legend>
          {NETS.map((n) => <button key={n} type="button" className="clay-btn" aria-pressed={world.clientNet === n} onClick={() => set({ clientNet: n })}>{n === 'bridge' ? 'bridge (default)' : n}</button>)}
        </fieldset>
        <fieldset className="dns-controls">
          <legend>and asks for</legend>
          {(Object.keys(TARGET) as Address[]).map((a) => <button key={a} type="button" className="clay-btn" aria-pressed={world.address === a} onClick={() => set({ address: a })}>{TARGET[a]}</button>)}
        </fieldset>

        <div className="canvas">
          <div className="dns-nets">
            {NETS.map((n) => (
              <div key={n} className="dns-net" data-client={world.clientNet === n || undefined}>
                <span className="file-title">{n}</span>
                {world.dbRunning && world.dbNets.includes(n) && <span className="dns-box">db</span>}
                {world.clientNet === n && <span className="dns-box client">client</span>}
              </div>
            ))}
          </div>
          <code>$ wget http://{TARGET[world.address]}/health</code>
          <p className="dns-why" role="status" data-ok={r.ok || undefined}>
            <b>{r.ok ? '{"status":"ok"}' : r.error}</b> · {r.why}
          </p>
        </div>

        {rec && <Recorded title={`Recording: ${rec}`} env={ENV} text={file(rec)} />}

        {lens === 'production' && (
          <div className="canvas internals">
            <p><b>Never hard-code container IPs.</b> Addresses are assigned when a container starts. Recorded: db moved from .2 to .3 after a restart, and its name kept working.</p>
            <Recorded title="The IP changes, the name does not" env={ENV} text={file('03-ip-changes')} />
          </div>
        )}

        {lens === 'internals' && (
          <div className="canvas internals">
            <p><b>Who answers the name:</b> on user-defined networks each container's <code>/etc/resolv.conf</code> points to Docker's embedded DNS server at <code>127.0.0.11</code>. It answers with the names and aliases of containers on the same networks.</p>
            <Recorded title="resolv.conf and nslookup on a user-defined network" env={ENV} text={file('02-user-network')} />
          </div>
        )}
      </div>
    </section>
  )
}
