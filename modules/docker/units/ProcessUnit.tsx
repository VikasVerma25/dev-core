import { useRef, useState } from 'react'
import { Check } from '../../../src/engine/Check'
import type { LensId } from '../../../src/engine/Lens'
import { useUnitProgress } from '../../../src/engine/progress'
import { Recorded } from '../../../src/engine/Recorded'
import { RungRail, type Rung } from '../../../src/engine/RungRail'
import type { Shared } from '../sims/namespace-lens/model'
import { NamespaceLab } from '../sims/namespace-lens/NamespaceLab'
import { T } from './T'
import './unit.css'

const raw = import.meta.glob('../recorded/process/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const rec = (n: string) => raw[`../recorded/process/${n}.txt`]
const ENV = 'Docker 29.10.2 · 2026-12-18 · the "host" is the sandbox\'s Docker host'
const LENS_FOR: Record<Rung, LensId> = { 1: 'surface', 2: 'surface', 3: 'production', 4: 'internals' }

export default function ProcessUnit() {
  const [shared, setSharedRaw] = useState<Shared>({ pid: false, net: false, uts: false })
  const [lens, setLens] = useState<LensId>('surface')
  const [rung, setRung] = useState<Rung>(1)
  const [answered, setAnswered] = useState(false)
  const [proved, prove] = useUnitProgress('docker/container-is-a-process')
  const sections = useRef<Record<Rung, HTMLElement | null>>({ 1: null, 2: null, 3: null, 4: null })

  // L2 task: a debugging container that sees the host's processes but keeps its own network.
  const setShared = (s: Shared) => {
    setSharedRaw(s)
    if (s.pid && !s.net) prove(2)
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
        <p className="eyebrow">Docker · A container is a process</p>
        <h1>A container is just a process</h1>
        <div className="situation panel">
          <p>
            The on-call engineer is checking the Tally server and runs <code>ps</code>. Among the system's processes is{' '}
            <code>python app.py</code>. "Is that our container? I thought containers were little virtual machines." Inside
            the container, the same program says it is process number 1. Both are right, and this unit shows why.
          </p>
        </div>

        <section ref={(el) => { sections.current[1] = el }} className="rung" aria-labelledby="b1">
          <h2 id="b1"><span className="rung-tag">L1</span> Basics: one process, two points of view</h2>
          <p>
            Start Tally and ask Docker for its process ID on the host. Then look at the host's process list.
          </p>
          <Recorded title="From the host" env={ENV} text={`${rec('01-run')}\n${rec('02-host-view')}`} />
          <p>
            There it is: an ordinary <code>python app.py</code> process. Its parent is a{' '}
            <T id="shim">containerd-shim</T> process that Docker started; there is no virtual machine in between.
          </p>
          <Recorded
            title="From inside the container"
            env={ENV}
            text={rec('03-container-view')}
            predict="Inside the container, which processes will the list show, and what will Tally's process ID be?"
          />
          <p>
            Inside, the container sees only its own processes (Tally, plus the shell that ran the listing), and Tally is{' '}
            <T id="pid-1" />. The kernel gives the container a private view using a{' '}
            <T id="namespace">namespace</T>. Both views are true at once: one process, with one ID on the host and another inside.
          </p>
          <Recorded title="Same kernel, different hostname" env={ENV} text={rec('05-kernel-hostname')} />
          <p>
            The kernel version is identical because there is only one kernel: the host's. A virtual machine would boot its own.
            (On Windows and macOS, Docker Desktop runs Linux containers inside one Linux VM, so there the containers share{' '}
            <i>that</i> VM's kernel.)
          </p>
          <Check
            question="A teammate says: 'Each container boots its own small Linux, like a VM, just lighter.' Based on the recordings, what is wrong with that?"
            onAnswer={() => setAnswered(true)}
            onPass={() => prove(1)}
            options={[
              { id: 'a', label: 'Nothing; the hostname differs, so it is a separate machine', why: 'The hostname is one of the things a namespace makes private. uname -r showed the same kernel on both sides.' },
              { id: 'b', label: 'Nothing boots: the container is a host process with a private view, running on the host\'s kernel', correct: true, why: 'The host sees python app.py in its own process list, and uname -r is the same kernel version inside and out.' },
              { id: 'c', label: 'Containers boot a kernel, but share it between containers', why: 'No kernel is booted at all. Tally started as a normal process under containerd-shim.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[2] = el }} className="rung" aria-labelledby="b2">
          <h2 id="b2"><span className="rung-tag">L2</span> Practitioner: what each namespace hides</h2>
          <p>Linux has one namespace type per kind of resource. Docker gives each container a new one of most types:</p>
          <div className="table-wrap">
          <table className="landscape">
            <thead><tr><th scope="col">Namespace</th><th scope="col">Makes private</th><th scope="col">Share with the host</th></tr></thead>
            <tbody>
              <tr><td>PID</td><td>which processes are visible, and their numbers</td><td><code>--pid=host</code></td></tr>
              <tr><td>Network</td><td>interfaces, IP addresses, ports, <code>localhost</code></td><td><code>--network=host</code></td></tr>
              <tr><td>Mount</td><td>the filesystem tree (the image's files)</td><td>no flag; volumes and bind mounts add host paths</td></tr>
              <tr><td>UTS</td><td>hostname</td><td><code>--uts=host</code></td></tr>
              <tr><td>IPC</td><td>shared memory, message queues</td><td><code>--ipc=host</code></td></tr>
              <tr><td>User</td><td>user and group IDs</td><td>not used by default (see L4)</td></tr>
              <tr><td>cgroup</td><td>the view of the cgroup tree</td><td><code>--cgroupns=host</code></td></tr>
              <tr><td>Time</td><td>offsets of the boot-time and monotonic clocks</td><td>no flag (see the <a href="#/docker/docker-run-trace">docker run unit</a>)</td></tr>
            </tbody>
          </table>
          </div>
          <p className="task">
            <b>Your task:</b> a teammate wants to run a debugging tool in a container that can see every process on the host,
            without giving it the host's network. Find the setup in the lab.{' '}
            {proved.has(2) && <b className="done">Done: it sees the host's processes and keeps its own network.</b>}
          </p>
          <p>
            Try <b>Network</b> on its own too, and look at the hostname. The docs say a <code>--network=host</code> container
            still has its own UTS namespace, and the recording agrees (different namespace ID), yet the name inside is the
            host's: Docker sets it to match.
          </p>
          <p>
            Being an ordinary process also means the host can act on it directly, without asking Docker:
          </p>
          <Recorded
            title="Pause and resume Tally from the host"
            env={ENV}
            text={rec('07-host-signal')}
            predict="On the host, you send SIGSTOP to Tally's host PID. What state will the kernel report for it?"
          />
        </section>

        <section ref={(el) => { sections.current[3] = el }} className="rung" aria-labelledby="b3">
          <h2 id="b3"><span className="rung-tag">L3</span> Production: limits, monitoring and debugging</h2>
          <p>
            A namespace limits what a process can <i>see</i>. A <T id="cgroup">cgroup</T> limits how much it can <i>use</i>. Tally was
            started with <code>-m 256m</code>; the limit is just a number Docker wrote into Tally's cgroup:
          </p>
          <Recorded title="Tally's cgroups and its memory limit, read on the host" env={`${ENV} · cgroup v1`} text={rec('06-cgroup')} />
          <p>
            268435456 bytes is 256 MiB. This sandbox runs cgroup v1, so the file is <code>memory.limit_in_bytes</code>; on
            cgroup v2 (current distributions) the same limit is in <code>memory.max</code>. What happens at the limit is the
            subject of the <a href="#/docker/memory-limits">memory unit</a>.
          </p>
          <ul>
            <li>
              <b>Monitoring:</b> host tools (<code>ps</code>, <code>top</code>, node exporters) see container processes,
              with host PIDs. A PID in the app's own logs is the inside number, and will not match.
            </li>
            <li>
              <b>Debugging slim images:</b> an image without a shell or tools can still be inspected. Start a tools container
              in its PID namespace: <code>docker run -it --pid=container:api &lt;tools image&gt;</code>. It sees Tally's
              processes without anything being installed into Tally's image.
            </li>
            <li>
              <b>Sharing is a trade-off:</b> each shared namespace removes one wall. Switch to the Production lens in the lab.
            </li>
          </ul>
          <Recorded
            title="A --pid=host container signals a host process"
            env={ENV}
            text={rec('13-pid-host-signal')}
            predict="A container started with --pid=host runs kill -STOP against a process on the host. Does it work?"
          />
          <Check
            question="Tally's image has no shell or ps. It is using 100% CPU and you want to see which of its threads or child processes is busy, without rebuilding the image. What do you do?"
            onPass={() => prove(3)}
            options={[
              { id: 'a', label: 'docker exec api ps', why: 'docker exec runs a program from Tally\'s own image; there is no ps in it.' },
              { id: 'b', label: 'Run a tools container with --pid=container:api and inspect from there', correct: true, why: 'It joins Tally\'s PID namespace, so its tools see Tally\'s processes. Nothing changes in Tally\'s image.' },
              { id: 'c', label: 'Restart Tally with --pid=host', why: 'Restarting loses the state you wanted to see, and it would give Tally a view of every host process.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[4] = el }} className="rung" aria-labelledby="b4">
          <h2 id="b4"><span className="rung-tag">L4</span> Senior: namespace IDs and what is not isolated</h2>
          <p>
            Switch to <b>Under the hood</b>. Every namespace has an ID, shown as a link in <code>/proc/&lt;pid&gt;/ns/</code>;
            two processes share a namespace exactly when the IDs match. The runtime creates new namespaces when it starts the
            container, and a process can join an existing one (that is what <code>--pid=container:api</code> does).
          </p>
          <Recorded
            title="Tally's namespace IDs vs a host shell's"
            env={`${ENV} · cgroup v1`}
            text={rec('04-namespaces')}
            predict="Which of these seven namespaces do you expect to be the same as the host's?"
          />
          <p>Five are private. Two were shared with the host, and both matter:</p>
          <ul>
            <li>
              <b>User:</b> no user namespace by default, so root in the container is UID 0 on the host, with a reduced set of
              privileges. Mounting host paths or the Docker socket turns that into real host access. User namespace
              remapping (<code>userns-remap</code>) or rootless Docker changes it. More in the{' '}
              <a href="#/docker/container-security">security unit</a>.
            </li>
            <li>
              <b>cgroup:</b> shared here. dockerd documents <code>private</code> as its default cgroup namespace mode, but this
              sandbox runs cgroup v1 and the container got the host's. The recorded behaviour holds for this setup; check{' '}
              <code>/proc/&lt;pid&gt;/ns/cgroup</code> on a cgroup v2 host rather than assuming.
            </li>
          </ul>
          <p>
            Also shared, always: the kernel itself. A kernel bug or a kernel setting affects every container on the host;
            namespaces cannot hide that.
          </p>
          <Check
            question="A security reviewer asks: 'If an attacker gets root inside the Tally container, are they root on the host?' What is the accurate answer for Docker's defaults?"
            onPass={() => prove(4)}
            options={[
              { id: 'a', label: 'No, the container has its own users', why: 'Without a user namespace, container UID 0 is host UID 0. The user namespace ID matched the host\'s in the recording.' },
              { id: 'b', label: 'Same UID 0 as the host, but with fewer privileges; host mounts, the Docker socket or --privileged can make it full host root', correct: true, why: 'The namespaces and the reduced capability set are the walls. Each mount or added privilege opens one.' },
              { id: 'c', label: 'Yes, completely: containers give no protection to root', why: 'Namespaces and a reduced capability set still apply. Root in a default container cannot, for example, see host processes.' },
            ]}
          />
          <details className="interview">
            <summary>Interview: “What is a container, at the operating-system level?”</summary>
            <p>
              A normal process (or group of processes) on the host kernel, placed in its own namespaces (what it can see:
              processes, network, filesystem, hostname, IPC) and cgroups (how much CPU and memory it can use), started from an
              image's filesystem. No guest kernel. The host sees it in <code>ps</code> with a host PID; inside, it is PID 1.
            </p>
            <p><i>Follow-up:</i> “So how is Docker on a Mac a container?” Docker Desktop runs a Linux VM, and the containers are processes inside that VM.</p>
            <p><i>Follow-up:</i> “What is not isolated?” The kernel; by default the user IDs (no user namespace); anything you share with flags or mounts.</p>
          </details>
          <details className="interview">
            <summary>Interview: “How do you debug a running container whose image has no shell?”</summary>
            <p>
              Join its namespaces from a tools image: <code>docker run -it --pid=container:&lt;name&gt; --network=container:&lt;name&gt; &lt;tools&gt;</code>.
              Or work from the host, where its processes are visible with host PIDs.
            </p>
            <p><i>Follow-up:</i> “Why not just add the tools to the image?” Bigger image, more to patch, more for an attacker to use.</p>
          </details>
        </section>

        <p className="draft-note">Draft · technical review pending. Every output above and every single-flag setup in the lab was recorded on Docker 29.10.2 (cgroup v1).</p>
      </article>

      <div className="bench-instrument">
        <NamespaceLab shared={shared} onShared={setShared} locked={!answered} lens={lens} onLens={setLens} />
      </div>
    </div>
  )
}
