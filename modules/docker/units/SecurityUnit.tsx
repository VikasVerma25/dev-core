import { useRef, useState } from 'react'
import { Check } from '../../../src/engine/Check'
import type { LensId } from '../../../src/engine/Lens'
import { useUnitProgress } from '../../../src/engine/progress'
import { Recorded } from '../../../src/engine/Recorded'
import { RungRail, type Rung } from '../../../src/engine/RungRail'
import { IsolationLab } from '../sims/isolation/IsolationLab'
import type { Setup } from '../sims/isolation/model'
import { T } from './T'
import './unit.css'

const raw = import.meta.glob('../recorded/security/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const rec = (n: string) => raw[`../recorded/security/${n}.txt`]
const ENV = 'Docker 29.10.2 · inside the sandbox (its own daemon) · 2026-12-18'
const LENS_FOR: Record<Rung, LensId> = { 1: 'surface', 2: 'surface', 3: 'production', 4: 'internals' }

export default function SecurityUnit() {
  const [setup, setSetupRaw] = useState<Setup>('docker-sock')
  const [lens, setLens] = useState<LensId>('surface')
  const [rung, setRung] = useState<Rung>(1)
  const [answered, setAnswered] = useState(false)
  const [proved, prove] = useUnitProgress('docker/container-security')
  const sections = useRef<Record<Rung, HTMLElement | null>>({ 1: null, 2: null, 3: null, 4: null })

  // L2 task: find the setup where the attacker cannot even write to the container's own filesystem.
  const setSetup = (s: Setup) => {
    setSetupRaw(s)
    if (s === 'hardened') prove(2)
  }
  const jump = (r: Rung) => {
    setRung(r)
    setLens(LENS_FOR[r])
    sections.current[r]?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }

  return (
    <div className="bench">
      <aside className="bench-rail">
        <RungRail current={rung} proved={proved} onJump={jump} />
      </aside>

      <article className="bench-story">
        <p className="eyebrow">Docker · Security</p>
        <h1>How isolated is it?</h1>
        <div className="situation panel">
          <p>
            A vendor's monitoring agent for Tally's server asks for <code>-v /var/run/docker.sock:/var/run/docker.sock</code>,
            "just to list containers". Six months later the agent has a remote-code bug. The question in the incident review:
            what could the attacker reach from inside that container?
          </p>
        </div>

        <section ref={(el) => { sections.current[1] = el }} className="rung" aria-labelledby="h1">
          <h2 id="h1"><span className="rung-tag">L1</span> Basics: the socket is the steering wheel</h2>
          <p>
            <code>docker.sock</code> is how the docker CLI talks to the daemon, which runs as root. Anything that can write to
            it can ask the daemon for anything, including a new container with the host's whole filesystem mounted. In the
            recordings below, "the host" is the sandbox and its own daemon.
          </p>
          <Recorded
            title="A container with the socket"
            env={ENV}
            text={rec('01-docker-sock')}
            predict="The agent's container has the socket. Can it read a file from the host's disk and stop another container?"
          />
          <Check
            question="Why is mounting docker.sock into a container equivalent to giving it root on the host?"
            onAnswer={() => setAnswered(true)}
            onPass={() => prove(1)}
            options={[
              { id: 'a', label: 'It can ask the root daemon to start a container that mounts the host filesystem', correct: true, why: 'Recorded: a second container read /work/marker.txt from the host.' },
              { id: 'b', label: 'The socket file contains the root password', why: 'It is an API endpoint, not a secret file. The API itself is the power.' },
              { id: 'c', label: 'It is only dangerous if the container also runs --privileged', why: 'Recorded with a default container: the socket alone was enough.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[2] = el }} className="rung" aria-labelledby="h2">
          <h2 id="h2"><span className="rung-tag">L2</span> Practitioner: what root in a container can and cannot do</h2>
          <p>
            Without user-namespace remapping, root in a container is uid 0 on the host. Docker limits it by keeping only 14 of
            the kernel's <T id="capability">capabilities</T> (the pieces root's power is split into) and by blocking some
            system calls:
          </p>
          <Recorded title="Root, but not allowed to mount or change the network" env={ENV} text={rec('03-root-limits')} />
          <p>
            <code>--privileged</code> removes those limits (all capabilities, host devices). The opposite direction is to
            take away even more:
          </p>
          <Recorded title="A hardened run" env={ENV} text={rec('04-hardened')} />
          <p className="task">
            <b>Your task:</b> in the lab, find the setup in which the attacker cannot even write to the container's own root
            filesystem.{' '}
            {proved.has(2) && <b className="done">Done: hardened.</b>}
          </p>
        </section>

        <section ref={(el) => { sections.current[3] = el }} className="rung" aria-labelledby="h3">
          <h2 id="h3"><span className="rung-tag">L3</span> Production: shrink what a compromise gets</h2>
          <ul>
            <li><b>No docker.sock, no <code>docker</code> group</b> for things that do not need to manage containers; Docker's docs say the docker group grants root-level privileges.</li>
            <li><b>Non-root user</b> in the image (<code>USER 10001</code>).</li>
            <li><b><code>--cap-drop ALL</code></b>, adding back only what the app needs (e.g. <code>NET_BIND_SERVICE</code> for ports below 1024).</li>
            <li><b><code>--read-only</code></b> with a <code>--tmpfs /tmp</code>, and <code>--security-opt no-new-privileges</code>.</li>
            <li><b>Never <code>--privileged</code></b> for applications. Keep the default seccomp and AppArmor/SELinux profiles on.</li>
          </ul>
          <Check
            question="A monitoring tool only needs to list containers and read their CPU and memory use. Safest way to give it that?"
            onPass={() => prove(3)}
            options={[
              { id: 'a', label: 'A filtering proxy in front of the socket that only allows read-only list/stats calls, or reading cgroup files', correct: true, why: 'The raw socket allows any API call, including creating containers.' },
              { id: 'b', label: 'Mount docker.sock read-only (:ro)', why: 'Recorded: with the socket mounted :ro, the container still stopped another container. :ro does not filter API requests.' },
              { id: 'c', label: 'Run the tool with --cap-drop ALL and mount the socket', why: 'Capabilities do not limit what the daemon will do on its behalf.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[4] = el }} className="rung" aria-labelledby="h4">
          <h2 id="h4"><span className="rung-tag">L4</span> Senior: the layers of isolation</h2>
          <p>
            Switch to <b>Under the hood</b>. A container is a process isolated by namespaces and limited by cgroups (earlier
            units), with root's power reduced by capabilities, seccomp (Docker's default profile disables around 44 system
            calls) and a mandatory access control profile (AppArmor here). They all share one kernel, so a kernel bug can cross
            all of them. Stronger boundaries cost something: user-namespace remapping or rootless Docker (root is no longer
            host root), or a VM per workload when tenants do not trust each other.
          </p>
          <Check
            question="Recorded: the default CapEff is a80425fb, with --privileged 3fffffffff. What does that difference mean?"
            onPass={() => prove(4)}
            options={[
              { id: 'a', label: 'Default keeps 14 capabilities; privileged has every capability the kernel defines, including SYS_ADMIN', correct: true, why: 'Each bit is one capability; SYS_ADMIN alone allows mounting filesystems (recorded).' },
              { id: 'b', label: 'Privileged containers run on a different kernel', why: 'Same kernel; just no capability limits.' },
              { id: 'c', label: 'The numbers are memory limits', why: 'They are capability bitmasks from /proc/self/status.' },
            ]}
          />
          <details className="interview">
            <summary>Interview: “Is a container a security boundary?”</summary>
            <p>
              Partly. Namespaces, cgroups, dropped capabilities, seccomp and AppArmor/SELinux make a default container much
              weaker than host root, but it shares the host kernel, and common shortcuts remove the boundary entirely:
              docker.sock, <code>--privileged</code>, host mounts, added capabilities. For untrusted code, add user namespaces
              or rootless mode, or a VM.
            </p>
            <p><i>Follow-up:</i> “What would you check first in a compose file?” Socket mounts, privileged, cap_add, host network/PID, host path mounts, the user.</p>
          </details>
        </section>

        <p className="draft-note">Draft · technical review pending. Recorded inside the sandbox against its own daemon; nothing on the capture host itself was touched. The kernel-bug and VM comparison are described, not recorded.</p>
      </article>

      <div className="bench-instrument">
        <IsolationLab setup={setup} onChange={setSetup} locked={!answered} lens={lens} onLens={setLens} />
      </div>
    </div>
  )
}
