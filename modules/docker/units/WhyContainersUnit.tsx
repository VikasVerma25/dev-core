import { useRef, useState } from 'react'
import { Check } from '../../../src/engine/Check'
import type { LensId } from '../../../src/engine/Lens'
import { useUnitProgress } from '../../../src/engine/progress'
import { Recorded } from '../../../src/engine/Recorded'
import { RungRail, type Rung } from '../../../src/engine/RungRail'
import { ShipLab } from '../sims/ship-env/ShipLab'
import type { Ship } from '../sims/ship-env/model'
import { T } from './T'
import './unit.css'

const raw = import.meta.glob('../recorded/why/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const rec = (n: string) => raw[`../recorded/why/${n}.txt`]
const ENV = 'Docker 29.10.2 · each "laptop" simulated by a python:<version>-slim container · 2026-12-18'
const LENS_FOR: Record<Rung, LensId> = { 1: 'surface', 2: 'surface', 3: 'production', 4: 'internals' }

export default function WhyContainersUnit() {
  const [ship, setShipRaw] = useState<Ship>('instructions')
  const [lens, setLens] = useState<LensId>('surface')
  const [rung, setRung] = useState<Rung>(1)
  const [answered, setAnswered] = useState(false)
  const [proved, prove] = useUnitProgress('docker/why-containers')
  const sections = useRef<Record<Rung, HTMLElement | null>>({ 1: null, 2: null, 3: null, 4: null })

  // L2 task: find the recorded way of shipping that works on all three machines.
  const setShip = (s: Ship) => {
    setShipRaw(s)
    if (s === 'image') prove(2)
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
        <p className="eyebrow">Docker · Why containers</p>
        <h1>Works on my machine</h1>
        <div className="situation panel">
          <p>
            Tally runs fine on Alice's laptop. Bob clones the repository, follows the README and gets an error from pip.
            Nobody changed the code. The difference is everything around the code: which Python each machine happens to
            have.
          </p>
        </div>

        <section ref={(el) => { sections.current[1] = el }} className="rung" aria-labelledby="w1">
          <h2 id="w1"><span className="rung-tag">L1</span> Basics: the code was never the whole program</h2>
          <p>
            A program needs a runtime, libraries, settings and an operating system around it. When each machine provides its
            own, they drift apart. Here the same <code>requirements.txt</code> meets two Pythons:
          </p>
          <Recorded
            title="Same requirements, two laptops"
            env={ENV}
            text={rec('01-two-laptops')}
            predict="Flask 3.0.3 is pinned. Will pip install it on Python 3.7?"
          />
          <Check
            question="Why did Bob's install fail although nobody changed the code?"
            onAnswer={() => setAnswered(true)}
            onPass={() => prove(1)}
            options={[
              { id: 'a', label: 'His machine provides Python 3.7, and Flask 3.0.3 requires Python 3.8 or newer', correct: true, why: 'pip says so: "Requires-Python >=3.8". The environment, not the code, differed.' },
              { id: 'b', label: 'The requirements file is broken', why: 'The same file installed cleanly on Python 3.12.' },
              { id: 'c', label: 'PyPI was down', why: 'pip listed every available version, so it reached PyPI.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[2] = el }} className="rung" aria-labelledby="w2">
          <h2 id="w2"><span className="rung-tag">L2</span> Practitioner: ship the environment, not instructions</h2>
          <p>
            Instead of telling each machine what to install, build an <T id="image">image</T> once: the runtime and packages
            are inside it. Every <T id="container">container</T> started from it gets exactly the same:
          </p>
          <Recorded title="Build once, run anywhere Docker runs" env={ENV} text={rec('02-same-image')} />
          <p className="task">
            <b>Your task:</b> in the lab, find the recorded way of shipping Tally that works on all three machines.{' '}
            {proved.has(2) && <b className="done">Done: the container image.</b>}
          </p>
        </section>

        <section ref={(el) => { sections.current[3] = el }} className="rung" aria-labelledby="w3">
          <h2 id="w3"><span className="rung-tag">L3</span> Production: what the image fixes, and what it does not</h2>
          <p>
            An image pins userland: the OS files, runtime and libraries. It does not pin the host's kernel, CPU architecture,
            configuration you pass at run time, or the services it talks to. Those are where later units find their
            incidents: <a href="#/docker/multi-arch">architecture</a>, <a href="#/docker/networking-basics">networking</a>,{' '}
            <a href="#/docker/memory-limits">limits</a>. And an image built from <code>python:3.12-slim</code> drifts too,
            unless the base is pinned by digest.
          </p>
          <Check
            question="Tally's image works on every laptop but fails on a new ARM server with exec format error. Why didn't the image prevent this?"
            onPass={() => prove(3)}
            options={[
              { id: 'a', label: 'An image contains binaries for one CPU architecture (unless it is multi-platform); the kernel and CPU come from the host', correct: true, why: 'See the multi-arch unit: an arm64 image on amd64 failed with exactly that error.' },
              { id: 'b', label: 'The server has the wrong Python', why: 'Python is inside the image; the host\'s Python does not matter.' },
              { id: 'c', label: 'Docker images only work on the machine that built them', why: 'Recorded runs here used images pulled from Docker Hub.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[4] = el }} className="rung" aria-labelledby="w4">
          <h2 id="w4"><span className="rung-tag">L4</span> Senior: containers vs virtual machines</h2>
          <p>
            Switch to <b>Under the hood</b>. A VM also ships the whole environment, but it boots its own kernel on virtual
            hardware. A container is a process on the host's kernel; Docker's docs put it as "every container on a machine
            shares that machine's kernel". Recorded here: a container started in under a second and an idle one used 340 KiB.
            The price is a weaker boundary: containers are separated by the shared kernel, VMs by a hardware boundary.
          </p>
          <Check
            question="A customer wants to run untrusted code from many of their own customers on one host. Containers or VMs?"
            onPass={() => prove(4)}
            options={[
              { id: 'a', label: 'VMs (or containers inside per-tenant VMs): mutually untrusted tenants need a stronger boundary than a shared kernel', correct: true, why: 'A kernel bug crosses every container on that kernel; a VM boundary does not share it.' },
              { id: 'b', label: 'Containers, because they are faster', why: 'Speed does not change the isolation boundary.' },
              { id: 'c', label: 'Containers with --privileged', why: 'That removes most of the isolation containers have.' },
            ]}
          />
          <details className="interview">
            <summary>Interview: “Why did containers win for shipping applications?”</summary>
            <p>
              They package the application with its userland (runtime, libraries) as an image that is built once and runs
              the same on laptops, CI and servers, and they start as ordinary processes on the host kernel, so they are fast
              and cheap. The OCI specifications made images and runtimes portable between tools.
            </p>
            <p><i>Follow-up:</i> “What doesn't an image make reproducible?” The kernel, the CPU architecture, run-time configuration and external services.</p>
          </details>
        </section>

        <p className="draft-note">Draft · technical review pending. Laptops are simulated with python:3.12-slim and python:3.7-slim containers in the sandbox; start times vary by host. The VM comparison and history are from the docs, not recorded.</p>
      </article>

      <div className="bench-instrument">
        <ShipLab ship={ship} onChange={setShip} locked={!answered} lens={lens} onLens={setLens} />
      </div>
    </div>
  )
}
