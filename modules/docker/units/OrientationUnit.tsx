// shortcut: unit content lives in TSX (type-checked terms); move prose to MDX only if non-developer authors join
import { useRef, useState } from 'react'
import { Check } from '../../../src/engine/Check'
import { CommandAnatomy } from '../../../src/engine/CommandAnatomy'
import type { LensId } from '../../../src/engine/Lens'
import { Recorded } from '../../../src/engine/Recorded'
import { useUnitProgress } from '../../../src/engine/progress'
import { RungRail, type Rung } from '../../../src/engine/RungRail'
import { AtAGlance } from '../sims/at-a-glance/AtAGlance'
import { T } from './T'
import './unit.css'

const raw = import.meta.glob('../recorded/orientation/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const rec = (name: string) => raw[`../recorded/orientation/${name}.txt`]
const ENV = 'Docker 29.10.2 · linux/amd64 · 2026-12-18'
const LENS_FOR: Record<Rung, LensId> = { 1: 'surface', 2: 'surface', 3: 'production', 4: 'internals' }

const LANDSCAPE = [
  ['Virtual machine', 'A full operating system with its own kernel on virtual hardware', 'You need a different kernel or OS, or a strong isolation boundary', 'You want fast start-up and many small services per machine'],
  ['Podman', 'A container engine without a background daemon, rootless by default; Docker-compatible commands', 'Rules forbid a root daemon; you want rootless containers', 'Your team depends on Docker Desktop or Compose-specific features'],
  ['containerd + nerdctl', 'The runtime Docker itself uses, driven directly', 'Minimal footprint, e.g. Kubernetes nodes', 'You want the full developer experience'],
  ['LXC / Incus', '"System containers" that run a whole Linux userland, like a light VM', 'You want a long-lived machine-like environment', 'You ship single-app images'],
  ['Buildpacks', 'Build images from source code without writing a Dockerfile', 'Many similar services, standard builds', 'You need fine control over the image'],
  ['virtualenv / Nix', 'Reproducible dependencies without containers', 'Only language packages differ', 'You need OS-level isolation or one deployable artifact'],
  ['Kubernetes', 'Runs containers across many machines and keeps them running', 'Many services, many servers, self-healing', 'Never a replacement for building images; it runs them'],
]

export default function OrientationUnit() {
  const [lens, setLens] = useState<LensId>('surface')
  const [rung, setRung] = useState<Rung>(1)
  const [proved, prove] = useUnitProgress('docker/orientation')
  const [, setScenarios] = useState<Set<string>>(new Set())
  const sections = useRef<Record<Rung, HTMLElement | null>>({ 1: null, 2: null, 3: null, 4: null })
  const passScenario = (id: string) =>
    setScenarios((s) => {
      const n = new Set(s).add(id)
      if (n.size === 4) prove(4)
      return n
    })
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
        <p className="eyebrow">Docker · Why containers</p>
        <h1>What Docker is for</h1>
        <div className="situation panel">
          <p>
            Your first day on the team that runs <b>Tally</b>, a small Python web API. The README says:{' '}
            <i>“We ship Tally as containers. Build the image, run it, check /health.”</i> You have never used Docker.
            By the end of this unit you will know what that sentence means, run it yourself, and know when Docker is the wrong tool.
          </p>
        </div>

        <section ref={(el) => { sections.current[1] = el }} className="rung" aria-labelledby="o1">
          <h2 id="o1"><span className="rung-tag">L1</span> Basics: the job Docker does</h2>
          <p>
            An app needs more than its code: a language runtime of the right version, libraries, system packages, settings.
            On your laptop they happen to be there. On a teammate's laptop, in CI or on a server they may be different or missing.
            That is the classic <i>“works on my machine”</i> problem.
          </p>
          <p>
            Docker packages the app <b>together with everything it needs in user space</b> (language runtime, libraries,
            system packages, files) into an <T id="image">image</T>, and runs it as an
            isolated <T id="container">container</T> that behaves the same wherever it runs. One thing is not packaged: the
            operating system kernel. Every container uses the kernel of the machine it runs on. You describe how to build the image in a{' '}
            <T id="dockerfile" />, and share images through a <T id="registry">registry</T>.
          </p>
          <p>Step through the diagram on the right (▶ or the arrow keys). Then answer this:</p>
          <Check
            question="You start two containers from the same image. Container 1 writes /tmp/note.txt. Can container 2 see the file?"
            onPass={() => prove(1)}
            options={[
              { id: 'a', label: 'Yes, they come from the same image', why: 'The image is read-only and shared, but each container writes to its own private writable layer on top of it.' },
              { id: 'b', label: 'No, each container has its own writable layer', correct: true, why: 'The image is shared and read-only; writes go to a per-container layer. To share data, use a volume.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[2] = el }} className="rung" aria-labelledby="o2">
          <h2 id="o2"><span className="rung-tag">L2</span> Practitioner: your first five commands</h2>
          <p>These are real outputs from building and running Tally. Select each part of a command to see what it does.</p>
          <CommandAnatomy
            caption="Build an image from the Dockerfile in the current folder"
            parts={[
              { text: 'docker build', note: 'Build an image by following a Dockerfile.' },
              { text: '-t tally', note: 'Tag (name) the image "tally". Without a version after a colon, the tag is "latest".' },
              { text: '.', note: 'The build context: send this folder to the builder. COPY can only use files from here.' },
            ]}
          />
          <Recorded title="docker image ls" env={ENV} text={rec('02-images')} />
          <p>
            Two sizes: <i>disk usage</i> is what the unpacked image takes on this machine; <i>content size</i> is the compressed
            data a registry would send. Newer Docker versions show both.
          </p>
          <CommandAnatomy
            caption="Start a container from the image"
            parts={[
              { text: 'docker run', note: 'Create a container from an image and start it.' },
              { text: '-d', note: 'Detached: run in the background and print the container ID.' },
              { text: '--name api', note: 'A name to refer to the container by, instead of its ID.' },
              { text: '-p 8000:8000', note: <>Publish: host port 8000 forwards to container port 8000. See <T id="port-publishing">port publishing</T>.</> },
              { text: 'tally', note: 'The image to start from.' },
            ]}
          />
          <Recorded title="docker run, then docker ps" env={ENV} text={`${rec('03-run')}\n${rec('04-ps')}`} />
          <Recorded title="Is it working? Request /health, then read its logs" env={ENV} text={`${rec('05-curl')}\n${rec('06-logs')}`} />
          <p>
            The logs are whatever the app prints to its output. Notice Flask warns this is a development server: fine for learning, not for production.
          </p>
          <Recorded title="Run a command inside the running container" env={ENV} text={rec('07-exec')} predict="docker exec runs ls /app inside the container. Which files will be listed?" />
          <p>
            Surprise: the Dockerfiles are inside the image too. <code>COPY . .</code> copied the whole folder because there is no{' '}
            <T id="dockerignore" />. Harmless here, but the same mistake ships <code>.git/</code> or secrets.{' '}
            <a href="#/docker/build-cache">The build cache unit</a> fixes it.
          </p>
          <Recorded title="Stop it, look again, remove it" env={ENV} text={`${rec('08-stop')}\n${rec('09-ps-a')}\n${rec('10-rm')}`} predict="After docker stop, what status and exit code will docker ps -a show for Tally?" />
          <p>
            <code>docker stop</code> ended the container with exit code <b>137</b>, which means it was killed, not shut down
            cleanly. Tally ignored the polite stop signal. Why that happens to almost every app is its own
            unit: <a href="#/docker/pid1-and-signals">the 10-second shutdown</a>.
          </p>
          <h3>When things go wrong on day one</h3>
          <p>
            <b>Port already in use.</b> A conflict happens when two containers try to bind the same <b>host IP address,
            protocol and port</b>. <code>-p 8000:8000</code> binds TCP port 8000 on all of the host's addresses, so the
            second container asking for the same thing fails. Publishing on different host addresses, or one on TCP and one
            on UDP (<code>-p 8000:8000/udp</code>), does not conflict. A non-Docker program already listening on that address
            and port blocks it too (that error text is not recorded here). Note the exit code{' '}
            <b>125</b>: Docker itself failed, not your app. And the container was still created, so its name is taken until you remove it.
          </p>
          <Recorded title="Starting a second container on the same host port" env={ENV} text={rec('11-port-conflict')} predict="Tally already publishes host port 8000. What happens when you start a second container with -p 8000:8000?" />
          <p>
            <b>Docker isn't reachable.</b> The <T id="docker-cli" /> could not talk to <T id="docker-engine" />: the engine is not
            running, the socket path is wrong, or your user lacks permission. (Recorded by pointing the CLI at a socket where nothing listens.)
          </p>
          <Recorded title="docker ps with no engine listening" env={ENV} text={rec('12-no-daemon')} />
          <p>
            <b>The container exits right away.</b> A container lives only as long as its main process. <code>docker ps -a</code>{' '}
            shows the exit code, <code>docker logs</code> shows what it printed before it stopped.
          </p>
          <Check
            question="You started Tally a minute ago, but docker ps shows nothing. What do you do first?"
            onPass={() => prove(2)}
            options={[
              { id: 'a', label: 'Run it again with the same command', why: 'You would hit the same failure, and the name "api" is still taken by the stopped container.' },
              { id: 'b', label: 'docker ps -a, then docker logs on the stopped container', correct: true, why: 'ps only lists running containers. -a shows stopped ones and their exit code; logs show what the app printed before it died.' },
              { id: 'c', label: 'Restart Docker', why: 'Docker is fine: it ran your container. The container itself stopped.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[3] = el }} className="rung" aria-labelledby="o3">
          <h2 id="o3"><span className="rung-tag">L3</span> Production: where Docker sits in delivery</h2>
          <p>
            In real teams, images are rarely built on laptops for production. CI builds them, pushes them to a registry, and
            servers or Kubernetes pull and run them. The diagram (Production lens) walks through it with the places it breaks.
          </p>
          <ul>
            <li><b>Slow CI builds</b>: fresh CI machines start with an empty <T id="build-cache">build cache</T>.</li>
            <li><b>“Same tag, different code”</b>: a <T id="tag">tag</T> such as <code>latest</code> can be moved to a new image at any time. Deploying by <T id="digest">digest</T> guarantees the exact bytes you tested.</li>
            <li><b>Pulls failing</b>: Docker Hub limits unauthenticated pulls to 100 per 6 hours per IP address; an image built for the wrong CPU architecture fails to start.</li>
          </ul>
          <Check
            question="Staging and production both run tally:latest, yet production behaves like last week's version. Most likely cause?"
            onPass={() => prove(3)}
            options={[
              { id: 'a', label: 'Docker caches containers between deploys', why: 'Each deploy starts new containers from whatever image the tag pointed to when pulled.' },
              { id: 'b', label: 'The tag pointed to different images when each environment pulled it', correct: true, why: 'Tags move; each machine keeps the image it pulled. Deploy by digest (or immutable version tags) to know exactly what runs.' },
              { id: 'c', label: 'Production has a slower CPU', why: 'Speed does not change which code runs.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[4] = el }} className="rung" aria-labelledby="o4">
          <h2 id="o4"><span className="rung-tag">L4</span> Senior: what it really is, and the alternatives</h2>
          <p>
            Switch to <b>Under the hood</b>. A container is not a small virtual machine: it is a normal process that the Linux
            kernel isolates with namespaces and limits with cgroups, running on a layered filesystem. Every container on a host
            shares one kernel. That is the source of both its speed and its weaker isolation.
          </p>
          <p>
            Images follow the <T id="oci" /> standards, so Docker is one tool among several that can build and run them.
          </p>
          <div className="table-wrap">
            <table className="landscape">
              <caption>Docker and its alternatives</caption>
              <thead><tr><th scope="col">Option</th><th scope="col">What it is</th><th scope="col">Choose it when</th><th scope="col">Not when</th></tr></thead>
              <tbody>{LANDSCAPE.map(([n, ...c]) => <tr key={n}><th scope="row">{n}</th>{c.map((x, i) => <td key={i}>{x}</td>)}</tr>)}</tbody>
            </table>
          </div>
          <h3>Prove it: pick the tool</h3>
          <Check
            question="An app needs a newer Linux kernel feature than your servers' kernel provides."
            onPass={() => passScenario('kernel')}
            options={[
              { id: 'a', label: 'Docker container with a newer base image', why: 'The base image brings user-space files only. Containers always run on the host kernel.' },
              { id: 'b', label: 'A virtual machine with the newer kernel', correct: true, why: 'Only a VM (or a new host) gives you a different kernel.' },
            ]}
          />
          <Check
            question="Security policy forbids a long-running root daemon on build machines."
            onPass={() => passScenario('rootless')}
            options={[
              { id: 'a', label: 'Podman, or Docker in rootless mode', correct: true, why: 'Podman needs no daemon and runs rootless by default; Docker also offers a rootless mode.' },
              { id: 'b', label: 'Kubernetes', why: 'Kubernetes runs containers on nodes; it does not change how build machines build images.' },
            ]}
          />
          <Check
            question="A data analyst needs a different set of Python packages for one script on their laptop."
            onPass={() => passScenario('venv')}
            options={[
              { id: 'a', label: 'A virtual environment is enough', correct: true, why: 'Only language packages differ. A container adds little here.' },
              { id: 'b', label: 'A Docker image for the script', why: 'It would work, but it is heavier than the problem needs.' },
            ]}
          />
          <Check
            question="Forty services on ten servers must restart automatically when they crash."
            onPass={() => passScenario('k8s')}
            options={[
              { id: 'a', label: 'Kubernetes running container images', correct: true, why: 'An orchestrator keeps the desired number of containers running across machines. You still build the images.' },
              { id: 'b', label: 'docker run on each server with a cron job', why: 'You would be rebuilding an orchestrator by hand.' },
            ]}
          />
          <details className="interview">
            <summary>Interview: “What is the difference between a container and a virtual machine?”</summary>
            <p>
              A VM virtualizes hardware and runs its own kernel. A container is a process on the host kernel, isolated with
              namespaces and limited with cgroups. So containers start faster and use less memory, but they share the kernel:
              a kernel bug or a misconfiguration can break isolation. VMs are a stronger boundary.
            </p>
            <p><i>Follow-up:</i> “Can you run a Windows container on a Linux host?” No: containers need a kernel of the same kind. Docker Desktop runs Linux containers on macOS and Windows by running a Linux VM.</p>
          </details>
          <details className="interview">
            <summary>Interview: “Image vs container?”</summary>
            <p>An image is a read-only template (layers plus configuration). A container is a running instance of it with its own writable layer, process and network. One image, many containers.</p>
          </details>
        </section>

        <p className="draft-note">Draft · technical review pending. Outputs recorded with {ENV}.</p>
      </article>

      <div className="bench-instrument">
        <AtAGlance key={lens} lens={lens} onLens={setLens} />
      </div>
    </div>
  )
}
