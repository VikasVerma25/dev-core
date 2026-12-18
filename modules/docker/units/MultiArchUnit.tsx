import { useRef, useState } from 'react'
import { Check } from '../../../src/engine/Check'
import type { LensId } from '../../../src/engine/Lens'
import { useUnitProgress } from '../../../src/engine/progress'
import { Recorded } from '../../../src/engine/Recorded'
import { RungRail, type Rung } from '../../../src/engine/RungRail'
import { runImage, type Setup } from '../sims/platform-match/model'
import { PlatformLab } from '../sims/platform-match/PlatformLab'
import { T } from './T'
import './unit.css'

const raw = import.meta.glob('../recorded/multi-arch/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const rec = (n: string) => raw[`../recorded/multi-arch/${n}.txt`]
const ENV = 'Docker 29.10.2 · x86_64 host · no emulation · 2026-12-18'
const LENS_FOR: Record<Rung, LensId> = { 1: 'surface', 2: 'surface', 3: 'production', 4: 'internals' }

export default function MultiArchUnit() {
  const [s, setSRaw] = useState<Setup>({ host: 'amd64', imageHas: ['arm64'], requested: null, emulation: false })
  const [lens, setLens] = useState<LensId>('surface')
  const [rung, setRung] = useState<Rung>(1)
  const [answered, setAnswered] = useState(false)
  const [proved, prove] = useUnitProgress('docker/multi-arch')
  const sections = useRef<Record<Rung, HTMLElement | null>>({ 1: null, 2: null, 3: null, 4: null })

  // L2 task: one image that starts natively on both servers.
  const setS = (x: Setup) => {
    setSRaw(x)
    const both = (['amd64', 'arm64'] as const).every((h) => runImage({ ...x, host: h, requested: null, emulation: false }).ok)
    if (both && !x.emulation) prove(2)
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
        <p className="eyebrow">Docker · Images</p>
        <h1>exec format error</h1>
        <div className="situation panel">
          <p>
            A developer builds Tally's image on a new ARM laptop and pushes it, because CI is down. The x86 production server
            pulls it and every container dies at once: <code>exec /bin/cat: exec format error</code>. The image is fine on the
            laptop. It is just built for the wrong CPU.
          </p>
        </div>

        <section ref={(el) => { sections.current[1] = el }} className="rung" aria-labelledby="m1">
          <h2 id="m1"><span className="rung-tag">L1</span> Basics: images contain machine code for one CPU family</h2>
          <p>
            Containers share the host's kernel and run directly on its CPU, so the programs in an <T id="image">image</T> must
            be compiled for that CPU architecture: <code>amd64</code> (x86_64, most servers) or <code>arm64</code> (Apple
            Silicon, many cloud ARM servers). Each image variant is labelled with a <i>platform</i> such as{' '}
            <code>linux/arm64</code>.
          </p>
          <Recorded
            title="An arm64 image on an x86_64 host"
            env={ENV}
            text={rec('03-cross-build').split('$ cat Dockerfile.copy')[1] ? '$ cat Dockerfile.copy' + rec('03-cross-build').split('$ cat Dockerfile.copy')[1] : ''}
            predict="The image was built for linux/arm64. What happens when an x86_64 server runs it?"
          />
          <Check
            question="What does 'exec format error' mean when a container starts?"
            onAnswer={() => setAnswered(true)}
            onPass={() => prove(1)}
            options={[
              { id: 'a', label: 'The program is compiled for a different CPU architecture than the host\'s', correct: true, why: 'The kernel cannot execute that machine code (and no emulator is registered).' },
              { id: 'b', label: 'The file has Windows line endings', why: 'That gives "no such file or directory" (previous unit).' },
              { id: 'c', label: 'The image is corrupted', why: 'It ran fine on the machine it was built for.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[2] = el }} className="rung" aria-labelledby="m2">
          <h2 id="m2"><span className="rung-tag">L2</span> Practitioner: one tag, many platforms</h2>
          <p>
            Most official images are <i>multi-platform</i>: one tag that holds a variant per platform. Docker picks the one
            that matches the host automatically. <code>--platform</code> forces another one:
          </p>
          <Recorded title="alpine:3.21 on an x86_64 host" env={ENV} text={rec('01-platforms')} />
          <Recorded
            title="Forcing the arm64 variant"
            env={ENV}
            text={rec('02-exec-format')}
            predict="alpine:3.21 has an arm64 variant. What happens with docker run --platform linux/arm64 on this x86_64 host?"
          />
          <p>Your own images can be multi-platform too:</p>
          <Recorded title="Building and pushing amd64 + arm64 under one tag" env={ENV} text={rec('04-multi-platform')} />
          <p className="task">
            <b>Your task:</b> in the lab, make <code>tally:1</code> start natively on both an x86 and an ARM server, without
            emulation.{' '}
            {proved.has(2) && <b className="done">Done: a multi-platform image.</b>}
          </p>
        </section>

        <section ref={(el) => { sections.current[3] = el }} className="rung" aria-labelledby="m3">
          <h2 id="m3"><span className="rung-tag">L3</span> Production: build where it runs, or for where it runs</h2>
          <ul>
            <li><b>Release images come from CI</b>, built with an explicit <code>--platform</code> list, never from a laptop.</li>
            <li><b>Building for another platform executes its programs.</b> Every <code>RUN</code> step runs inside the target platform's image; without emulation it fails, while <code>COPY</code> works:</li>
          </ul>
          <Recorded title="Cross-building without emulation" env={ENV} text={rec('03-cross-build').split('$ cat Dockerfile.copy')[0]} />
          <ul>
            <li><b>Three ways out</b> (Docker's docs): QEMU emulation (easiest, can be much slower), native builder nodes per platform (fast), or cross-compilation in a stage that runs on the build platform.</li>
          </ul>
          <Check
            question="An x86 CI runner must produce an arm64 image whose Dockerfile runs npm ci and a compile step. The build fails with exec format error. Options?"
            onPass={() => prove(3)}
            options={[
              { id: 'a', label: 'Add QEMU emulation to the builder, add an arm64 builder node, or cross-compile from the build platform', correct: true, why: 'RUN executes target-platform programs; each option gives it a way to run or avoids running them.' },
              { id: 'b', label: 'Add --platform linux/arm64 to docker run in production', why: 'The build already fails; and on an x86 server it would not run anyway.' },
              { id: 'c', label: 'Replace RUN with COPY', why: 'COPY cannot install dependencies or compile.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[4] = el }} className="rung" aria-labelledby="m4">
          <h2 id="m4"><span className="rung-tag">L4</span> Senior: indexes, binfmt_misc and cross-compilation</h2>
          <p>
            Switch to <b>Under the hood</b>. A multi-platform tag points to an index (a manifest list) with one manifest per
            platform; the engine selects by platform when pulling. Emulation works through the kernel's{' '}
            <code>binfmt_misc</code>: registering QEMU as the handler for foreign executables (Docker's docs use{' '}
            <code>docker run --privileged --rm tonistiigi/binfmt --install all</code>). That is a host-wide kernel setting,
            which is why the recordings here were made without it.
          </p>
          <p>
            Cross-compilation avoids emulation: pin the build stage to <code>FROM --platform=$BUILDPLATFORM</code> and compile
            with <code>TARGETOS</code>/<code>TARGETARCH</code> (for Go, <code>GOOS</code>/<code>GOARCH</code>), then copy the
            binary into the target-platform final stage, which only needs <code>COPY</code>.
          </p>
          <Check
            question="Why does FROM --platform=$BUILDPLATFORM in the build stage remove the need for emulation?"
            onPass={() => prove(4)}
            options={[
              { id: 'a', label: 'The compile steps run natively on the builder; only the output targets the other platform', correct: true, why: 'The final stage just copies files in, which needs no execution of foreign code.' },
              { id: 'b', label: 'It makes the image multi-platform', why: 'The --platform list on the build does that; this line controls where the build stage runs.' },
              { id: 'c', label: 'It installs QEMU automatically', why: 'It avoids needing QEMU at all.' },
            ]}
          />
          <details className="interview">
            <summary>Interview: “Our image works on Macs but fails in production with exec format error.”</summary>
            <p>
              Architecture mismatch: arm64 image on amd64 servers. Confirm with <code>docker image inspect -f '{'{{.Architecture}}'}'</code>{' '}
              and <code>imagetools inspect</code>. Fix the pipeline: build in CI with <code>--platform</code> for the targets
              (multi-platform image), using emulation, native nodes or cross-compilation. Pin deployments to digests.
            </p>
            <p><i>Follow-up:</i> “Why did it run on the developer's Mac?” The Mac is arm64, the image was arm64.</p>
          </details>
        </section>

        <p className="draft-note">Draft · technical review pending. Recorded on an x86_64 host with no emulation registered; the ARM-host and emulation cases in the lab are simulated.</p>
      </article>

      <div className="bench-instrument">
        <PlatformLab s={s} onChange={setS} locked={!answered} lens={lens} onLens={setLens} />
      </div>
    </div>
  )
}
