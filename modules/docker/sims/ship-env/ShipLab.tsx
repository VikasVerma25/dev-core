import { LensSwitch, type LensId } from '../../../../src/engine/Lens'
import { Recorded } from '../../../../src/engine/Recorded'
import { MACHINES, run, SHIPS, type Machine, type Ship } from './model'
import '../packet-path/packet.css'
import '../data-survival/storage.css'

const raw = import.meta.glob('../../recorded/why/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const file = (n: string) => raw[`../../recorded/why/${n}.txt`]
const ENV = 'Docker 29.10.2 · each "laptop" simulated by a python:<version>-slim container · 2026-12-18'
const REC: Record<Ship, string | null> = { instructions: '01-two-laptops', vm: null, image: '02-same-image' }

export function ShipLab({ ship, onChange, locked, lens, onLens }: {
  ship: Ship
  onChange: (s: Ship) => void
  locked: boolean
  lens: LensId
  onLens: (l: LensId) => void
}) {
  const rec = REC[ship]
  return (
    <section className="panel lab shiplab" aria-label="Shipping lab" data-locked={locked || undefined}>
      <header className="lab-head">
        <h2>How does Tally reach each machine?</h2>
        <span className={`badge ${ship === 'vm' ? 'simulated' : 'recorded'}`} title={ship === 'vm' ? 'Not recorded: described from the docs' : 'Recorded on Docker 29.10.2'}>
          {ship === 'vm' ? 'Illustrative' : 'Matches a recording'}
        </span>
        <LensSwitch value={lens} onChange={onLens} />
      </header>

      <div className="lab-body" inert={locked || undefined}>
        <fieldset className="pk-controls">
          <legend>Ship Tally as</legend>
          {(Object.keys(SHIPS) as Ship[]).map((s) => (
            <button key={s} type="button" className="clay-btn" aria-pressed={ship === s} onClick={() => onChange(s)}>{SHIPS[s].label}</button>
          ))}
        </fieldset>

        <div className="canvas">
          <p>{SHIPS[ship].how}</p>
          <div className="table-wrap">
            <table className="st-grid">
              <thead><tr><th scope="col">machine</th><th scope="col">its Python</th><th scope="col">Tally gets</th><th scope="col">pip install</th></tr></thead>
              <tbody>
                {(Object.keys(MACHINES) as Machine[]).map((m) => {
                  const r = run(ship, m)
                  return (
                    <tr key={m}>
                      <th scope="row">{MACHINES[m].label}</th>
                      <td>{MACHINES[m].python}</td>
                      <td>Python {r.python}</td>
                      <td><span className="st-cell" data-kept={r.installs || undefined}>{r.installs ? 'works' : 'fails'}</span></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {ship === 'vm' && <p className="pk-why">Consistent too, but each VM boots its own operating system and kernel. Not recorded here: no VM was started on the capture host.</p>}
        </div>

        {rec && <Recorded title={`Recording: ${rec}`} env={ENV} text={file(rec)} />}

        {lens === 'production' && (
          <div className="canvas internals">
            <p><b>When a container is the wrong tool:</b> software that needs a different kernel or OS (a Windows app on a Linux host), workloads from tenants who do not trust each other (a VM is a stronger boundary), desktop GUI apps, or a single static binary that already runs everywhere you deploy it.</p>
          </div>
        )}

        {lens === 'internals' && (
          <div className="canvas internals">
            <p><b>Where containers came from.</b> <code>chroot()</code> (in 4.4BSD and SVr4) changes a process's root directory, but its man page says it is not a sandbox. FreeBSD jails built on that idea and also virtualised users and networking. On Linux, kernel namespaces and cgroups made the same possible; LXC is "a userspace interface for the Linux kernel containment features". Docker made images easy to build and share; in June 2015 Docker, CoreOS and others launched the OCI, which now publishes the image, runtime and distribution specifications.</p>
            <Recorded title="What one small container costs" env="Docker 29.10.2 · sandbox limited to 2 CPUs · 2026-12-18" text={file('03-cost')} />
          </div>
        )}
      </div>
    </section>
  )
}
