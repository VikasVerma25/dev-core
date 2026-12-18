import { useRef, useState } from 'react'
import { Check } from '../../../src/engine/Check'
import type { LensId } from '../../../src/engine/Lens'
import { useUnitProgress } from '../../../src/engine/progress'
import { Recorded } from '../../../src/engine/Recorded'
import { RungRail, type Rung } from '../../../src/engine/RungRail'
import { BaseLab } from '../sims/base-pick/BaseLab'
import type { Needs } from '../sims/base-pick/model'
import { T } from './T'
import './unit.css'

const raw = import.meta.glob('../recorded/base-images/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const rec = (n: string) => raw[`../recorded/base-images/${n}.txt`]
const ENV = 'Docker 29.10.2 · linux/amd64 · 2026-12-18'
const LENS_FOR: Record<Rung, LensId> = { 1: 'surface', 2: 'surface', 3: 'production', 4: 'internals' }

export default function BaseImageUnit() {
  const [needs, setNeedsRaw] = useState<Needs>({ python312: false, manylinuxWheels: false, shellForDebugging: false })
  const [lens, setLens] = useState<LensId>('surface')
  const [rung, setRung] = useState<Rung>(1)
  const [answered, setAnswered] = useState(false)
  const [proved, prove] = useUnitProgress('docker/base-image-choice')
  const sections = useRef<Record<Rung, HTMLElement | null>>({ 1: null, 2: null, 3: null, 4: null })

  // L2 task: turn on all three requirements and see which bases are left.
  const setNeeds = (n: Needs) => {
    setNeedsRaw(n)
    if (n.python312 && n.manylinuxWheels && n.shellForDebugging) prove(2)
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
        <h1>Choosing a base image</h1>
        <div className="situation panel">
          <p>
            A security scan flags hundreds of packages in Tally's image, built <code>FROM python:3.12</code>. One teammate
            wants alpine ("it's tiny"), another wants distroless ("no shell, nothing to exploit"), a third wants to keep things
            as they are ("everything works"). Each is partly right.
          </p>
        </div>

        <section ref={(el) => { sections.current[1] = el }} className="rung" aria-labelledby="b1">
          <h2 id="b1"><span className="rung-tag">L1</span> Basics: the base is everything you did not write</h2>
          <p>
            The <code>FROM</code> line decides the operating system files, the C library, the language runtime and every tool
            in your <T id="image">image</T>. The same Python can come in very different packages:
          </p>
          <Recorded
            title="Sizes on disk"
            env={ENV}
            text={rec('01-sizes')}
            predict="Rank python:3.12, python:3.12-slim, python:3.12-alpine and distroless python3 by size."
          />
          <Check
            question="Why does the base image choice matter for security, apart from size?"
            onAnswer={() => setAnswered(true)}
            onPass={() => prove(1)}
            options={[
              { id: 'a', label: 'Every package in it is something that can have a vulnerability and must be patched', correct: true, why: 'Recorded: python:3.12 has 469 Debian packages, slim 87.' },
              { id: 'b', label: 'Smaller images run faster', why: 'Runtime speed barely depends on unused files on disk.' },
              { id: 'c', label: 'Only the base image is scanned', why: 'Scanners look at everything; the base usually contributes most of it.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[2] = el }} className="rung" aria-labelledby="b2">
          <h2 id="b2"><span className="rung-tag">L2</span> Practitioner: what each option gives up</h2>
          <Recorded title="Shell, package manager, packages and C library" env={ENV} text={rec('02-contents')} />
          <ul>
            <li><b>Full (<code>python:3.12</code>)</b>: compilers and tools included; large.</li>
            <li><b>slim</b>: Debian with only what Python needs; installing from source may need build tools added.</li>
            <li><b>alpine</b>: small, but musl instead of glibc. Software that assumes glibc can break, and Python wheels differ.</li>
            <li><b>distroless</b>: no shell, no package manager. Note the Python version it ships (recorded: 3.11).</li>
            <li><b>scratch</b>: empty; only for static binaries.</li>
          </ul>
          <p className="task">
            <b>Your task:</b> in the lab, switch on all three of Tally's requirements and see which bases still fit.{' '}
            {proved.has(2) && <b className="done">Done: python:3.12-slim is the smallest that fits all three.</b>}
          </p>
        </section>

        <section ref={(el) => { sections.current[3] = el }} className="rung" aria-labelledby="b3">
          <h2 id="b3"><span className="rung-tag">L3</span> Production: build fat, ship slim</h2>
          <ul>
            <li><b>Multi-stage builds</b>: compile and install with the full image, copy the result into a slim or distroless runtime stage. Docker's best practices suggest exactly this split.</li>
            <li><b>Trusted, current sources</b>: Docker Official Images or verified publishers, rebuilt regularly (<code>docker build --pull</code>) so base fixes reach production.</li>
            <li><b>Debugging without a shell</b>: distroless offers <code>:debug</code> variants with a busybox shell; keep them for incidents, not production.</li>
          </ul>
          <Check
            question="Tally depends on a package that ships only manylinux wheels. What happens on python:3.12-alpine?"
            onPass={() => prove(3)}
            options={[
              { id: 'a', label: 'pip cannot use the manylinux wheel and tries to build from source, which needs compilers (or fails)', correct: true, why: 'Recorded: pip on alpine looks for musllinux wheels.' },
              { id: 'b', label: 'It installs the manylinux wheel; Python hides libc differences', why: 'Wheels with C code are built against a specific libc.' },
              { id: 'c', label: 'Nothing changes; alpine is just smaller', why: 'The C library differs, and that matters for compiled code.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[4] = el }} className="rung" aria-labelledby="b4">
          <h2 id="b4"><span className="rung-tag">L4</span> Senior: libc, wheels and the patch pipeline</h2>
          <p>
            Switch to <b>Under the hood</b>. glibc and musl are different C libraries; programs compiled against one do not
            run on the other unless statically linked. Python's packaging encodes that in wheel tags (<code>manylinux_…</code>{' '}
            vs <code>musllinux_…</code>). The base also decides your patch pipeline: who publishes fixes, how fast, and whether
            your build pulls them. Pinning by digest gives reproducible builds but opts out of automatic fixes, so pair it with
            a bot or job that proposes updates.
          </p>
          <Check
            question="You pin FROM python:3.12-slim@sha256:… for reproducibility. What must you add?"
            onPass={() => prove(4)}
            options={[
              { id: 'a', label: 'A routine (bot or scheduled job) that bumps the digest when the base is updated, plus rebuilds', correct: true, why: 'Docker\'s docs note that pinning opts you out of automatic security fixes.' },
              { id: 'b', label: 'Nothing: digests receive security updates', why: 'A digest never changes; that is the point.' },
              { id: 'c', label: 'Switch to latest', why: 'That trades reproducibility away; keep the pin and update it deliberately.' },
            ]}
          />
          <details className="interview">
            <summary>Interview: “Alpine, slim or distroless for a Python service?”</summary>
            <p>
              Default to slim (glibc, compatible wheels, small enough). Alpine when every dependency has musllinux wheels and
              you know musl's differences. Distroless for a smaller attack surface when the runtime version fits and you can
              debug without a shell. Build in a full image, copy into the runtime stage; rebuild regularly.
            </p>
            <p><i>Follow-up:</i> “Why is alpine sometimes slower to build for Python?” Missing wheels mean compiling from source.</p>
          </details>
        </section>

        <p className="draft-note">Draft · technical review pending. Sizes, contents and wheel tags recorded on Docker 29.10.2 (linux/amd64); image sizes change with every upstream release.</p>
      </article>

      <div className="bench-instrument">
        <BaseLab needs={needs} onChange={setNeeds} locked={!answered} lens={lens} onLens={setLens} />
      </div>
    </div>
  )
}
