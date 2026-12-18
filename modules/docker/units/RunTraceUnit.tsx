import { useRef, useState } from 'react'
import { Check } from '../../../src/engine/Check'
import type { LensId } from '../../../src/engine/Lens'
import { useUnitProgress } from '../../../src/engine/progress'
import { Recorded } from '../../../src/engine/Recorded'
import { RungRail, type Rung } from '../../../src/engine/RungRail'
import { CallChainLab } from '../sims/call-chain/CallChainLab'
import { SCENARIOS, type Scenario } from '../sims/call-chain/model'
import { T } from './T'
import './unit.css'

const raw = import.meta.glob('../recorded/run-trace/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const rec = (n: string) => raw[`../recorded/run-trace/${n}.txt`]
const ENV = 'Docker 29.10.2 · 2026-12-18'
const LENS_FOR: Record<Rung, LensId> = { 1: 'surface', 2: 'surface', 3: 'production', 4: 'internals' }

export default function RunTraceUnit() {
  const [scenario, setScenario] = useState<Scenario>(SCENARIOS[3])
  const [lens, setLens] = useState<LensId>('surface')
  const [rung, setRung] = useState<Rung>(1)
  const [answered, setAnswered] = useState(false)
  const [proved, prove] = useUnitProgress('docker/docker-run-trace')
  const sections = useRef<Record<Rung, HTMLElement | null>>({ 1: null, 2: null, 3: null, 4: null })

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
        <h1>What happens on docker run</h1>
        <div className="situation panel">
          <p>
            A new Tally release fails to start. The deploy log shows one long line: <i>failed to create task for container:
            failed to create shim task: OCI runtime create failed: runc create failed: unable to start container process …
            exec: "tally-api": executable file not found in $PATH</i>. Five programs are named in one sentence. Which one
            actually failed, and is the bug in Docker or in the release?
          </p>
        </div>

        <section ref={(el) => { sections.current[1] = el }} className="rung" aria-labelledby="t1">
          <h2 id="t1"><span className="rung-tag">L1</span> Basics: a relay of five programs</h2>
          <p>
            <code>docker run</code> is not one program doing everything. It is a relay, and each runner has one job:
          </p>
          <ol>
            <li><b>docker</b>, the CLI: reads your flags and sends one request to the engine. It is only a client.</li>
            <li><b>dockerd</b>, the <T id="docker-engine">engine</T>: checks the request, finds the image (pulling it from a <T id="registry">registry</T> if needed), and prepares storage and networking.</li>
            <li><b>containerd</b>: manages the container's lifecycle and hands it to a shim.</li>
            <li><b><T id="shim">containerd-shim</T></b>: one per container; it runs runc and then stays as the container's parent.</li>
            <li><b>runc</b>: asks the kernel to create the <T id="namespace">namespaces</T> and <T id="cgroup">cgroups</T>, starts your command inside them, and exits.</li>
          </ol>
          <p>containerd and runc together are the <T id="container-runtime">container runtime</T>. Here is the chain while a container runs:</p>
          <Recorded
            title="The chain behind one running container"
            env={ENV}
            text={rec('01-chain')}
            predict="While a container runs, which of these programs will you find in the process list: dockerd, containerd, containerd-shim, runc?"
          />
          <p>
            No <code>runc</code>: it exits once the app is started. The shim is the app's parent. And no separate{' '}
            <code>containerd</code> process either: since Docker 29.8, dockerd runs containerd <i>inside its own process</i>{' '}
            when no system containerd is installed, which is the case in this sandbox. On a typical server install
            (the <code>containerd.io</code> package), containerd is a separate service.
          </p>
          <Check
            question="Which program asks the Linux kernel to create the container's namespaces and cgroups?"
            onAnswer={() => setAnswered(true)}
            onPass={() => prove(1)}
            options={[
              { id: 'a', label: 'The docker CLI', why: 'The CLI only sends an API request. It can even run on another machine.' },
              { id: 'b', label: 'dockerd', why: 'dockerd prepares the container and passes it on; it does not create the process itself.' },
              { id: 'c', label: 'runc', correct: true, why: 'runc reads the container\'s configuration and creates the namespaces, cgroups and process, then exits.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[2] = el }} className="rung" aria-labelledby="t2">
          <h2 id="t2"><span className="rung-tag">L2</span> Practitioner: read an error by its layer</h2>
          <p>
            Each layer words its errors differently, and the exit code of <code>docker run</code> tells you how far the request
            got. Docker's own codes are documented:
          </p>
          <ul>
            <li><b>125</b>: Docker itself failed: a bad flag, an image that cannot be pulled, a request dockerd rejects.</li>
            <li><b>126</b>: the command exists in the image but cannot be run (for example, not executable).</li>
            <li><b>127</b>: the command is not found in the image.</li>
            <li><b>Anything else</b>: the container ran, and this is your app's own <T id="exit-code" />.</li>
          </ul>
          <p className="task">
            <b>In the lab:</b> play each failure and watch where the request stops. Then read the situation's error again: the
            phrases <i>OCI runtime create failed</i> and <i>executable file not found</i> point at runc and at the image's
            contents. Docker worked; the release's image has no <code>tally-api</code> command on its PATH.
          </p>
          <Check
            question="Tally's deploy now fails with: docker: Error response from daemon: failed to set up container networking: driver failed programming external connectivity … Bind for 0.0.0.0:8000 failed: port is already allocated (exit 125). Which layer refused it, and where do you look?"
            onPass={() => prove(2)}
            options={[
              { id: 'a', label: 'runc: the app could not open its port', why: 'No "OCI runtime" in the message, and the app never started. The port is a host-side setting.' },
              { id: 'b', label: 'dockerd, while setting up networking: something on the host already holds port 8000', correct: true, why: '"Error response from daemon" with no runtime part, exit 125. Look for the other container or program on that host port (recorded in the orientation unit).' },
              { id: 'c', label: 'The app: Flask crashed on start', why: 'An app failure would show your app\'s output and its own exit code, not 125.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[3] = el }} className="rung" aria-labelledby="t3">
          <h2 id="t3"><span className="rung-tag">L3</span> Production: start-up time and daemon restarts</h2>
          <p>
            Switch to the <b>Production</b> lens. Starting a container whose image is already on the host took about 0.3 s in
            these recordings. The first run of an image that was not there took 3.4 s, almost all of it pulling. That is the
            cost a fresh server pays when it scales out or replaces a node, and it grows with image size.
            Smaller images and pulling ahead of time cut it.
          </p>
          <p>
            <code>docker events</code> shows the same run from dockerd's side: <code>create</code>, <code>start</code>,{' '}
            <code>die</code>, <code>destroy</code>, with timestamps. It is the first place to look when containers start and
            stop on their own.
          </p>
          <p>
            <b>What happens to running containers when dockerd stops?</b> By default, Docker shuts them down. With{' '}
            <code>"live-restore": true</code> in <code>daemon.json</code>, containers keep running while the daemon is down,
            which allows a daemon upgrade without stopping Tally. It works only for patch upgrades, not for Windows
            containers. It is possible because the shim, not dockerd, is each container's parent.
          </p>
          <Check
            question="Ops must upgrade Docker from 29.10.1 to 29.10.2 on the server running Tally, and want no downtime. What makes that possible?"
            onPass={() => prove(3)}
            options={[
              { id: 'a', label: 'Nothing: containers always stop with dockerd', why: 'That is only the default. Live restore changes it.' },
              { id: 'b', label: 'Enable live-restore beforehand; containers keep running while dockerd restarts', correct: true, why: 'A patch upgrade (29.10.x) is exactly what live restore supports. A major upgrade is not.' },
              { id: 'c', label: 'Run Tally with --restart always', why: 'A restart policy starts the container again after it stops, so there is still downtime.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[4] = el }} className="rung" aria-labelledby="t4">
          <h2 id="t4"><span className="rung-tag">L4</span> Senior: the OCI runtime contract</h2>
          <p>
            Switch to <b>Under the hood</b>. Between containerd and runc sits a standard: the <T id="oci" /> runtime
            specification. containerd writes a <b>bundle</b>, a directory with a <code>config.json</code> (command, environment,
            namespaces, limits, capabilities) and a root filesystem. Any OCI runtime can run it. The spec defines the
            operations <code>create</code>, <code>start</code>, <code>kill</code> and <code>delete</code>, and the states{' '}
            <i>creating → created → running → stopped</i>.
          </p>
          <Recorded
            title="A running container's bundle, and runc's own list"
            env={ENV}
            text={rec('02-bundle')}
            predict="config.json lists the namespaces runc should create. Based on the previous unit, which types will be missing?"
          />
          <p>
            The namespace list confirms the previous unit: no <code>user</code> (no remapping) and no <code>cgroup</code> (the
            host's, on this cgroup v1 sandbox), and it adds one more: <code>time</code>. The error in the situation also makes
            sense now: runc's <i>create</i> step sets up everything and then fails to find the command, so the container never
            reaches <i>running</i>.
          </p>
          <p>
            The shim is what lets the layers above restart. It stays as the container's parent and collects its exit status,
            and containerd reconnects to existing shims when it starts.
          </p>
          <Check
            question="During an incident, dockerd is restarted (live-restore enabled). Afterwards docker ps still shows Tally running with the same PID. Why did the app survive?"
            onPass={() => prove(4)}
            options={[
              { id: 'a', label: 'runc kept it alive', why: 'runc exited right after starting the app; it is not running.' },
              { id: 'b', label: 'Its parent is the containerd-shim, not dockerd, so restarting dockerd does not touch it', correct: true, why: 'The shim holds the process and its exit status; the daemon reconnects to it on start.' },
              { id: 'c', label: 'Docker restarted the container so quickly that the PID was reused', why: 'Then it would be a new process with a new start time and, almost always, a new PID.' },
            ]}
          />
          <details className="interview">
            <summary>Interview: “Walk me through what happens when you run docker run.”</summary>
            <p>
              The CLI parses flags and calls the Engine API. dockerd validates the request, pulls the image if it is missing,
              prepares the filesystem (snapshot of the image layers plus a writable layer) and networking, then asks containerd
              to create the container. containerd starts a shim, which runs runc with an OCI bundle. runc creates the
              namespaces and cgroups, starts the process as PID 1 and exits; the shim stays as the parent.
            </p>
            <p><i>Follow-up:</i> “Where would 'executable file not found' come from?” runc, during create: the image lacks the command. Exit 127.</p>
            <p><i>Follow-up:</i> “What happens to containers if dockerd crashes?” Stopped by default; kept running with live-restore.</p>
          </details>
          <details className="interview">
            <summary>Interview: “A container exits with 125, another with 127, another with 3. What does each tell you?”</summary>
            <p>125: Docker failed before the container ran (flags, image, daemon rules, host networking). 127: the command was not found in the image. 3: the app ran and chose to exit with 3; read its logs.</p>
          </details>
        </section>

        <p className="draft-note">Draft · technical review pending. Every scenario in the lab and every output above was recorded on Docker 29.10.2 with containerd embedded in dockerd.</p>
      </article>

      <div className="bench-instrument">
        <CallChainLab scenario={scenario} onScenario={setScenario} locked={!answered} lens={lens} onLens={setLens} />
      </div>
    </div>
  )
}
