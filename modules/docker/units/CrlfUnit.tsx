import { useRef, useState } from 'react'
import { Check } from '../../../src/engine/Check'
import type { LensId } from '../../../src/engine/Lens'
import { useUnitProgress } from '../../../src/engine/progress'
import { Recorded } from '../../../src/engine/Recorded'
import { RungRail, type Rung } from '../../../src/engine/RungRail'
import { EntrypointLab } from '../sims/entrypoint-exec/EntrypointLab'
import { start, type Script } from '../sims/entrypoint-exec/model'
import { T } from './T'
import './unit.css'

const raw = import.meta.glob('../recorded/crlf/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const rec = (n: string) => raw[`../recorded/crlf/${n}.txt`]
const ENV = 'Docker 29.10.2 · alpine:3.21 · 2026-12-18'
const LENS_FOR: Record<Rung, LensId> = { 1: 'surface', 2: 'surface', 3: 'production', 4: 'internals' }

export default function CrlfUnit() {
  const [s, setSRaw] = useState<Script>({ eol: 'crlf', shebang: '/bin/sh', executable: true, via: 'exec' })
  const [lens, setLens] = useState<LensId>('surface')
  const [rung, setRung] = useState<Rung>(1)
  const [answered, setAnswered] = useState(false)
  const [proved, prove] = useUnitProgress('docker/crlf-entrypoint')
  const sections = useRef<Record<Rung, HTMLElement | null>>({ 1: null, 2: null, 3: null, 4: null })

  // L2 task: start cleanly with the exec-form entrypoint (no sh wrapper hiding the \r).
  const setS = (x: Script) => {
    setSRaw(x)
    const o = start(x)
    if (x.via === 'exec' && o.exit === 0) prove(2)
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
        <p className="eyebrow">Docker · Storage</p>
        <h1>The file that does not exist</h1>
        <div className="situation panel">
          <p>
            A new teammate on Windows adds an <code>entrypoint.sh</code> to Tally. On their laptop everything builds. In CI the
            container dies at once: <code>exec /entrypoint.sh: no such file or directory</code>. They open a shell in the
            image, and <code>/entrypoint.sh</code> is right there, executable.
          </p>
        </div>

        <section ref={(el) => { sections.current[1] = el }} className="rung" aria-labelledby="c1">
          <h2 id="c1"><span className="rung-tag">L1</span> Basics: the missing file is not the script</h2>
          <p>
            Text files end each line with an invisible line ending: Linux uses LF (one byte, <code>\n</code>), Windows uses
            CRLF (two bytes, <code>\r\n</code>). A shell script that starts as the container's <T id="entrypoint">entrypoint</T> is run
            by the kernel, which reads the first line (<code>#!/bin/sh</code>, the "shebang") to find the interpreter.
          </p>
          <Recorded
            title="A script saved with CRLF line endings"
            env={ENV}
            text={rec('01-symptom')}
            predict="The script exists and is executable, but was saved on Windows with CRLF. What does docker run print?"
          />
          <Recorded title="What the first line really contains" env={ENV} text={rec('02-bytes')} />
          <Check
            question="exec /entrypoint.sh: no such file or directory — but the file exists. What is missing?"
            onAnswer={() => setAnswered(true)}
            onPass={() => prove(1)}
            options={[
              { id: 'a', label: 'The interpreter named on the #! line (here "/bin/sh\\r")', correct: true, why: 'The kernel cannot find the interpreter and reports the error against the script.' },
              { id: 'b', label: 'The script was not copied into the image', why: 'ls showed it in the image, executable.' },
              { id: 'c', label: 'The execute permission', why: 'That gives "permission denied" (exit 126), not "no such file".' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[2] = el }} className="rung" aria-labelledby="c2">
          <h2 id="c2"><span className="rung-tag">L2</span> Practitioner: same message, other causes</h2>
          <Recorded
            title="LF endings, but an interpreter the image lacks"
            env={ENV}
            text={rec('03-missing-interpreter')}
            predict="alpine has no bash. A clean LF script starts with #!/bin/bash. What happens?"
          />
          <p>
            Identical output. So check both: the line ending (<code>head -n1 file | od -c</code>) and whether the interpreter
            exists in the image. Converting the file fixes the CRLF case:
          </p>
          <Recorded title="Converted to LF" env={ENV} text={rec('05-fixed')} />
          <p>
            Wrapping the script as <code>sh /entrypoint.sh</code> hides the error, but not the problem: every line still ends
            in <code>\r</code>, which leaks into values.
          </p>
          <Recorded title="Run through sh instead" env={ENV} text={rec('04-via-sh')} />
          <p className="task">
            <b>Your task:</b> in the lab, get a clean start with <code>ENTRYPOINT ["/entrypoint.sh"]</code>.{' '}
            {proved.has(2) && <b className="done">Done: LF, a real interpreter, executable.</b>}
          </p>
        </section>

        <section ref={(el) => { sections.current[3] = el }} className="rung" aria-labelledby="c3">
          <h2 id="c3"><span className="rung-tag">L3</span> Production: fix it in Git, not in each Dockerfile</h2>
          <ul>
            <li>
              <b>Where CRLF comes from:</b> with <code>core.autocrlf=true</code> (a common setting on Windows), Git checks
              text files out with CRLF, and editors may save new files that way. The image then copies whatever is in the working folder.
            </li>
            <li>
              <b>Fix in the repository:</b> a <code>.gitattributes</code> rule like <code>*.sh text eol=lf</code> keeps shell
              scripts LF in everyone's working folder; Git consults <code>core.autocrlf</code> only for paths without such
              attributes. This
              project does exactly that.
            </li>
            <li><b>Catch it early:</b> a CI step that rejects scripts containing <code>\r</code>, before an image is built.</li>
          </ul>
          <Check
            question="Your team has Windows and Linux developers. What prevents this bug for everyone?"
            onPass={() => prove(3)}
            options={[
              { id: 'a', label: 'Commit a .gitattributes with *.sh text eol=lf', correct: true, why: 'It travels with the repository, so every checkout gets LF scripts regardless of personal Git settings.' },
              { id: 'b', label: 'Ask everyone to set core.autocrlf=false', why: 'A personal setting that each new machine must remember. Attributes in the repo are enforced for all.' },
              { id: 'c', label: 'Add RUN dos2unix to every Dockerfile', why: 'It treats the symptom in each image and needs dos2unix installed; the repository should not contain CRLF scripts.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[4] = el }} className="rung" aria-labelledby="c4">
          <h2 id="c4"><span className="rung-tag">L4</span> Senior: execve, ENOENT, and exit codes</h2>
          <p>
            Switch to <b>Under the hood</b>. The runtime starts PID 1 with the <code>execve</code> system call. For a script,
            the kernel opens the interpreter named on the <code>#!</code> line; if that fails, execve returns ENOENT ("no such
            file or directory"), and the runtime reports it with the script's path. The same rule explains the bash case, and
            it also covers a binary whose dynamic loader is missing (a glibc build on a musl image such as alpine; not
            recorded here).
          </p>
          <p>
            The exit code is not stable across versions: Docker 29.10.2 returned 255 here, while an earlier recording with an
            older runc returned 1 for the same mistake. Match on the message, not the number.
          </p>
          <Check
            question="A Go binary built on Ubuntu (dynamically linked against glibc) fails in an alpine image with 'no such file or directory', although it exists. Most likely cause?"
            onPass={() => prove(4)}
            options={[
              { id: 'a', label: 'Its dynamic loader (glibc\'s ld-linux) is not in the image, so execve fails with ENOENT', correct: true, why: 'Like a missing #! interpreter. Build statically (CGO_ENABLED=0) or use a glibc-based image.' },
              { id: 'b', label: 'CRLF line endings in the binary', why: 'Binaries have no line endings; this is about the loader.' },
              { id: 'c', label: 'alpine blocks binaries from other distributions', why: 'It does not; the binary just needs libraries and a loader the image lacks.' },
            ]}
          />
          <details className="interview">
            <summary>Interview: “Container fails with exec …: no such file or directory, but the file is there.”</summary>
            <p>
              Three suspects: CRLF in the shebang (<code>od -c</code> the first line), an interpreter missing from the image
              (<code>#!/bin/bash</code> on alpine), or a missing dynamic loader for a binary (<code>ldd</code>/<code>file</code>).
              All are execve ENOENT on a file other than the one named. Prevent CRLF with <code>.gitattributes</code> and a CI
              check.
            </p>
            <p><i>Follow-up:</i> “Why does sh entrypoint.sh work then?” sh reads the file itself; the shebang is just a comment to it, but each line keeps its \r.</p>
          </details>
        </section>

        <p className="draft-note">Draft · technical review pending. Recorded on Docker 29.10.2 with alpine:3.21; the missing-loader case is explained from the execve rule, not recorded.</p>
      </article>

      <div className="bench-instrument">
        <EntrypointLab s={s} onChange={setS} locked={!answered} lens={lens} onLens={setLens} />
      </div>
    </div>
  )
}
