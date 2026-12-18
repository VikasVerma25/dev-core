import { useRef, useState } from 'react'
import { Check } from '../../../src/engine/Check'
import type { LensId } from '../../../src/engine/Lens'
import { useUnitProgress } from '../../../src/engine/progress'
import { RungRail, type Rung } from '../../../src/engine/RungRail'
import { FridayLab } from '../sims/friday/FridayLab'
import { allSolved, empty, minutes, type Progress, type SymptomId } from '../sims/friday/model'
import './unit.css'

const LENS_FOR: Record<Rung, LensId> = { 1: 'surface', 2: 'surface', 3: 'production', 4: 'internals' }

export default function FridayUnit() {
  const [progress, setProgressRaw] = useState<Progress>(empty)
  const [active, setActive] = useState<SymptomId>('api')
  const [clue, setClue] = useState<string | null>(null)
  const [lens, setLens] = useState<LensId>('surface')
  const [rung, setRung] = useState<Rung>(1)
  const [answered, setAnswered] = useState(false)
  const [proved, prove] = useUnitProgress('docker/friday-deploy')
  const sections = useRef<Record<Rung, HTMLElement | null>>({ 1: null, 2: null, 3: null, 4: null })

  // L2 task: find the cause of all three alerts.
  const setProgress = (p: Progress) => {
    setProgressRaw(p)
    if (allSolved(p)) prove(2)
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
        <p className="eyebrow">Docker · Capstone</p>
        <h1>The Friday deploy</h1>
        <div className="situation panel">
          <p>
            Friday afternoon, Tally ships a release that "only tidied things up": a shorter start line for the API, a smaller
            memory limit for the CSV import worker, and a simpler Dockerfile. Twenty minutes later three alerts fire at once.
            You are on call. Every clue in this incident is real output recorded in earlier units.
          </p>
        </div>

        <section ref={(el) => { sections.current[1] = el }} className="rung" aria-labelledby="f1">
          <h2 id="f1"><span className="rung-tag">L1</span> Basics: read the symptoms precisely</h2>
          <p>
            Incidents are solved by the exact words of an error: "refused" and "reset" mean different things, and an exit code
            is a clue, not a verdict.
          </p>
          <Check
            question="The worker shows Exited (137). What does that tell you on its own?"
            onAnswer={() => setAnswered(true)}
            onPass={() => prove(1)}
            options={[
              { id: 'a', label: 'It was killed with SIGKILL (128 + 9); check OOMKilled to know whether the kernel did it for memory', correct: true, why: 'Recorded in the restarts unit: a container killed by hand also exits 137 with OOMKilled=false.' },
              { id: 'b', label: 'It ran out of memory', why: 'Often, but not always: 137 means SIGKILL from any source.' },
              { id: 'c', label: 'Python crashed with an exception', why: 'An uncaught exception exits 1.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[2] = el }} className="rung" aria-labelledby="f2">
          <h2 id="f2"><span className="rung-tag">L2</span> Practitioner: work the incident</h2>
          <p>
            In the lab, each alert offers clues (each costs time on the simulated clock) and candidate causes. Open the clue
            you need, not every clue, and name the cause.
          </p>
          <p className="task">
            <b>Your task:</b> find the cause of all three alerts.{' '}
            {proved.has(2) && <b className="done">Done in {minutes(progress)} simulated minutes.</b>}
          </p>
        </section>

        <section ref={(el) => { sections.current[3] = el }} className="rung" aria-labelledby="f3">
          <h2 id="f3"><span className="rung-tag">L3</span> Production: triage, then prevent</h2>
          <p>
            Switch to <b>Production</b>. Fix the outage first; a slow pipeline is important but not urgent. Then turn each cause
            into a check that would have stopped the release: a smoke test that calls <code>/health</code> through the
            published port, a load test of the import with its real limit, a CI build-time budget.
          </p>
          <Check
            question="Which single check in CI would have caught the API outage before release?"
            onPass={() => prove(3)}
            options={[
              { id: 'a', label: 'Start the image with its real -p mapping and call /health from outside the container', correct: true, why: 'From inside the container /health worked (recorded); only the outside call shows the 127.0.0.1 bind.' },
              { id: 'b', label: 'docker exec into the container and call localhost:8000', why: 'Recorded: that succeeds even with the broken bind.' },
              { id: 'c', label: 'Check that the container status is Up', why: 'It was Up the whole time.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[4] = el }} className="rung" aria-labelledby="f4">
          <h2 id="f4"><span className="rung-tag">L4</span> Senior: the post-incident review</h2>
          <p>
            Switch to <b>Under the hood</b>. Three unrelated causes landed in one release, which made them arrive together and
            look like one disaster. A senior review asks why the system allowed it: small releases, checks that exercise the
            way the container is really run, and limits set from measurements rather than tidiness.
          </p>
          <Check
            question="In the review, someone proposes 'no deploys on Fridays'. What is the stronger action?"
            onPass={() => prove(4)}
            options={[
              { id: 'a', label: 'Add the missing checks (outside health call, import under its limit, build-cache budget) and ship smaller changes', correct: true, why: 'They catch these causes on any day; a calendar rule only moves the incident.' },
              { id: 'b', label: 'Remove the memory limit so the worker never dies', why: 'Then a leak takes down the host instead of one container.' },
              { id: 'c', label: 'Roll back faster next time', why: 'Useful, but it does not stop the next bad release.' },
            ]}
          />
          <details className="interview">
            <summary>Interview: “Tell me about an incident with several causes.”</summary>
            <p>
              Separate the symptoms, triage by user impact, and read each error exactly ("reset" vs "refused", OOMKilled vs
              137). Fix forward or roll back for the outage first. Afterwards, turn each cause into an automated check and
              shrink release size.
            </p>
            <p><i>Follow-up:</i> “How did you know it wasn't one root cause?” Each symptom had its own direct evidence; nothing linked them except the release.</p>
          </details>
        </section>

        <p className="draft-note">Draft · technical review pending. The clues are recordings from the networking, memory, restarts and build-cache units (Docker 29.10.2); the incident clock is simulated.</p>
      </article>

      <div className="bench-instrument">
        <FridayLab
          progress={progress} onChange={setProgress} active={active} onActive={setActive}
          clue={clue} onClue={setClue} locked={!answered} lens={lens} onLens={setLens}
        />
      </div>
    </div>
  )
}
