import { LensSwitch, type LensId } from '../../../../src/engine/Lens'
import { Recorded } from '../../../../src/engine/Recorded'
import { ACTIONS, can, decodeCaps, SETUPS, type Action, type Setup } from './model'
import '../packet-path/packet.css'
import '../secret-leak/secret.css'

const raw = import.meta.glob('../../recorded/security/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const file = (n: string) => raw[`../../recorded/security/${n}.txt`]
const ENV = 'Docker 29.10.2 · inside the sandbox (its own daemon) · 2026-12-18'
const REC: Record<Setup, string> = { 'docker-sock': '01-docker-sock', default: '03-root-limits', privileged: '02-capabilities', hardened: '04-hardened' }

export function IsolationLab({ setup, onChange, locked, lens, onLens }: {
  setup: Setup
  onChange: (s: Setup) => void
  locked: boolean
  lens: LensId
  onLens: (l: LensId) => void
}) {
  const caps = decodeCaps(SETUPS[setup].capsHex)

  return (
    <section className="panel lab isolationlab" aria-label="Isolation lab" data-locked={locked || undefined}>
      <header className="lab-head">
        <h2>An attacker gets a shell in the container</h2>
        <span className="badge recorded" title="Each setup was recorded in the sandbox; the action list combines the recordings with capability rules">Composed from recordings</span>
        <LensSwitch value={lens} onChange={onLens} />
      </header>

      <div className="lab-body" inert={locked || undefined}>
        <fieldset className="pk-controls">
          <legend>The monitoring agent runs</legend>
          {(Object.keys(SETUPS) as Setup[]).map((s) => (
            <button key={s} type="button" className="clay-btn" aria-pressed={setup === s} onClick={() => onChange(s)}>{SETUPS[s].label}</button>
          ))}
        </fieldset>

        <div className="canvas">
          <code>$ docker run {SETUPS[setup].flags} monitor</code>
          <div className="file-title">From that shell, it can</div>
          <ul className="sec-places">
            {(Object.keys(ACTIONS) as Action[]).map((a) => (
              <li key={a} data-leak={can(setup, a) || undefined}>{ACTIONS[a]}: <b>{can(setup, a) ? 'yes' : 'no'}</b></li>
            ))}
          </ul>
          <p className="pk-why" role="status" data-ok={(setup === 'hardened') || undefined}>
            {setup === 'docker-sock' && 'The socket is the Docker API. Whoever can talk to it can start a container that mounts the host\'s root filesystem: full control, whatever the agent\'s own capabilities.'}
            {setup === 'privileged' && 'All capabilities and all host devices. Mounting the host disk, loading modules: the container boundary is mostly gone.'}
            {setup === 'default' && 'Root, but with 14 capabilities only: enough for ordinary programs, not for mounting or reconfiguring the network.'}
            {setup === 'hardened' && 'No capabilities, a non-root user, a read-only root filesystem: an attacker starts with very little.'}
          </p>
        </div>

        <Recorded title={`Recording: ${REC[setup]}`} env={ENV} text={file(REC[setup])} />

        {lens === 'production' && (
          <div className="canvas internals">
            <p><b>Treat docker.sock like root's password.</b> Membership in the <code>docker</code> group, a mounted socket, or a TCP API without TLS all grant root-level control of the host. Monitoring tools that need container data can often read it another way (cgroup files, a read-only proxy that only allows GET requests to specific endpoints).</p>
          </div>
        )}

        {lens === 'internals' && (
          <div className="canvas internals">
            <p><b>Capabilities, decoded:</b> the kernel splits root's power into capabilities. This setup's effective set (<code>CapEff</code>) is <code>{SETUPS[setup].capsHex}</code>, i.e. {caps.length === 0 ? 'none' : caps.length > 20 ? `all ${caps.length}` : caps.join(', ')}.</p>
            <p>Docker also applies a seccomp profile (blocks around 44 of 300+ system calls) and, where available, an AppArmor or SELinux profile.</p>
            <Recorded title="CapEff for default, --cap-drop ALL and --privileged" env={ENV} text={file('02-capabilities')} />
          </div>
        )}
      </div>
    </section>
  )
}
