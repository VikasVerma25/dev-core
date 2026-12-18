import { LensSwitch, type LensId } from '../../../../src/engine/Lens'
import { Recorded } from '../../../../src/engine/Recorded'
import { flags, view, type Ns, type Shared, type Side } from './model'
import './ns.css'

const raw = import.meta.glob('../../recorded/process/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const file = (n: string) => raw[`../../recorded/process/${n}.txt`]

// The two sides as recorded: a default container and the host (the sandbox's Docker host).
const side = (text: string) => ({
  processes: [...text.matchAll(/^ {2}(\d+)\t(.*)$/gm)].map((m) => ({ pid: m[1], cmd: m[2].trim() })),
  hostname: /hostname: (\S+)/.exec(text)![1],
  interfaces: /network interfaces: (.*)/.exec(text)![1].trim(),
})
const SIDES: Record<Side, ReturnType<typeof side>> = { container: side(file('08-ns-default')), host: side(file('12-host-reference')) }

const SINGLE: Record<string, string> = { '': '08-ns-default', pid: '09-ns-pid-host', net: '10-ns-net-host', uts: '11-ns-uts-host' }
const NS: { id: Ns; label: string; hides: string }[] = [
  { id: 'pid', label: 'PID', hides: 'which processes it can see' },
  { id: 'net', label: 'Network', hides: 'interfaces, IP addresses, ports' },
  { id: 'uts', label: 'UTS', hides: 'hostname' },
]

export function NamespaceLab({ shared, onShared, locked, lens, onLens }: {
  shared: Shared
  onShared: (s: Shared) => void
  locked: boolean
  lens: LensId
  onLens: (l: LensId) => void
}) {
  const v = view(shared)
  const on = NS.filter((n) => shared[n.id]).map((n) => n.id)
  const rec = SINGLE[on.join('')]
  const procs = SIDES[v.processes].processes

  return (
    <section className="panel lab nslab" aria-label="Namespace lab" data-locked={locked || undefined}>
      <header className="lab-head">
        <h2>Namespace lab</h2>
        <span className={`badge ${rec ? 'recorded' : 'simulated'}`} title={rec ? 'This exact setup was recorded on Docker 29.10.2' : 'Combined from the single-flag recordings'}>
          {rec ? 'Matches a recording' : 'Composed from recordings'}
        </span>
        <LensSwitch value={lens} onChange={onLens} />
      </header>

      <div className="lab-body" inert={locked || undefined}>
        <fieldset className="ns-controls">
          <legend>Share a namespace with the host</legend>
          {NS.map((n) => (
            <button key={n.id} type="button" className="clay-btn" aria-pressed={shared[n.id]} onClick={() => onShared({ ...shared, [n.id]: !shared[n.id] })}>
              {n.label} <small>({n.hides})</small>
            </button>
          ))}
        </fieldset>

        <div className="canvas">
          <code>$ docker run --rm {flags(shared).map((f) => `${f} `)}python:3.12-slim sh /view.sh</code>
        </div>

        <div className="canvas ns-view">
          <div className="file-title">What the container sees</div>
          <dl>
            <dt>Processes</dt>
            <dd data-host={v.processes === 'host' || undefined}>
              <ul className="ns-procs">
                {procs.map((p) => <li key={p.pid}><span className="pid">{p.pid}</span> <code>{p.cmd}</code></li>)}
              </ul>
              {v.processes === 'host'
                ? 'Every process on the host, including dockerd and other containers.'
                : 'Only its own processes; the first one is PID 1.'}
            </dd>
            <dt>Hostname</dt>
            <dd data-host={v.hostname === 'host' || undefined}>
              <code>{SIDES[v.hostname].hostname}</code> {v.hostname === 'host' ? '(the host\'s name)' : '(the container ID, Docker\'s default)'}
              {shared.net && !shared.uts && <small> Still its own UTS namespace: Docker copies the host's name into it.</small>}
            </dd>
            <dt>Network interfaces</dt>
            <dd data-host={v.interfaces === 'host' || undefined}><code>{SIDES[v.interfaces].interfaces}</code></dd>
          </dl>
          <p className="ns-legend"><span data-host /> = the host's, not the container's own</p>
        </div>

        {lens === 'production' && (
          <div className="canvas internals">
            <p><b>When teams share namespaces on purpose:</b> a debugging container that needs to see another container's processes (<code>--pid=container:api</code>) or the host's (<code>--pid=host</code>, for tools like htop); <code>--network=host</code> to skip Docker's network translation, at the cost of port isolation (<code>-p</code> is then ignored).</p>
            <p><b>The cost:</b> every shared namespace removes one wall. In the recordings, a <code>--pid=host</code> container with Docker's default settings paused a process running on the host (<code>13-pid-host-signal</code>).</p>
          </div>
        )}

        {lens === 'internals' && (
          <div className="canvas internals">
            <p>
              Each namespace has an ID, visible as a link under <code>/proc/&lt;pid&gt;/ns/</code>. Two processes are in the same
              namespace exactly when the IDs match. Tally's container, recorded from the host:
            </p>
            <NsTable />
            <p>Docker only shares a namespace with the host when you ask, except two that were shared by default here; see L4.</p>
          </div>
        )}

        {rec && <Recorded title={`Recording: ${rec}`} env="Docker 29.10.2 · 2026-12-18" text={file(rec)} />}
      </div>
    </section>
  )
}

function NsTable() {
  const text = file('04-namespaces')
  const [tally, host] = text.split('/proc/self/ns')
  const ids = (t: string) => Object.fromEntries([...t.matchAll(/^(\w+) -> \w+:\[(\d+)\]$/gm)].map((m) => [m[1], m[2]]))
  const a = ids(tally), b = ids(host)
  return (
    <table className="ns-table">
      <thead><tr><th>Namespace</th><th>Tally (PID 1 in its container)</th><th>A host shell</th></tr></thead>
      <tbody>
        {Object.keys(a).map((n) => (
          <tr key={n} data-same={a[n] === b[n] || undefined}>
            <th>{n}</th><td><code>{a[n]}</code></td><td><code>{b[n]}</code></td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
