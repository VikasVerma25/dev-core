import { useRef, useState } from 'react'
import { Check } from '../../../src/engine/Check'
import type { LensId } from '../../../src/engine/Lens'
import { useUnitProgress } from '../../../src/engine/progress'
import { Recorded } from '../../../src/engine/Recorded'
import { RungRail, type Rung } from '../../../src/engine/RungRail'
import { ReadinessLab } from '../sims/readiness/ReadinessLab'
import type { Where } from '../sims/readiness/model'
import { T } from './T'
import './unit.css'

const raw = import.meta.glob('../recorded/production/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const rec = (n: string) => raw[`../recorded/production/${n}.txt`]
const ENV = 'Docker 29.10.2 · buildx v0.39.1 · 2026-12-18'
const LENS_FOR: Record<Rung, LensId> = { 1: 'surface', 2: 'surface', 3: 'production', 4: 'internals' }

export default function ProductionUnit() {
  const [side, setSideRaw] = useState<'before' | 'after'>('before')
  const [where, setWhereRaw] = useState<Where>('image')
  const [seen, setSeen] = useState<Set<Where>>(new Set())
  const [lens, setLens] = useState<LensId>('surface')
  const [rung, setRung] = useState<Rung>(1)
  const [answered, setAnswered] = useState(false)
  const [proved, prove] = useUnitProgress('docker/production-hygiene')
  const sections = useRef<Record<Rung, HTMLElement | null>>({ 1: null, 2: null, 3: null, 4: null })

  // L2 task: review the "after" image in all three places.
  const track = (next: Set<Where>) => {
    setSeen(next)
    if (next.size === 3) prove(2)
  }
  const setSide = (s: 'before' | 'after') => {
    setSideRaw(s)
    track(s === 'after' ? new Set([where]) : new Set())
  }
  const setWhere = (w: Where) => {
    setWhereRaw(w)
    if (side === 'after') track(new Set(seen).add(w))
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
        <p className="eyebrow">Docker · Production</p>
        <h1>Production readiness</h1>
        <div className="situation panel">
          <p>
            A customer will run Tally on their own servers. Before the hand-over, their security team sends a questionnaire:
            does it run as root, what is inside it, can it fill the disk, what happens when it crashes? Tally's image "works".
            Can you answer from evidence rather than memory?
          </p>
        </div>

        <section ref={(el) => { sections.current[1] = el }} className="rung" aria-labelledby="p1">
          <h2 id="p1"><span className="rung-tag">L1</span> Basics: ask docker, not the Dockerfile's author</h2>
          <p>
            Most questions can be answered from the <T id="image">image</T> itself. Here is the current Tally image next to a
            reviewed version:
          </p>
          <Recorded
            title="The review"
            env={ENV}
            text={rec('01-review')}
            predict="The after image sets USER 10001. What will id print for its group?"
          />
          <Check
            question="Look at the group in the after image's id output. What does it mean?"
            onAnswer={() => setAnswered(true)}
            onPass={() => prove(1)}
            options={[
              { id: 'a', label: 'The user is not root, but its primary group is root, so it can use files that are group-writable by root', correct: true, why: 'USER with only a uid leaves the root group; Docker\'s reference says the root group is used when there is no primary group. Use USER 10001:10001.' },
              { id: 'b', label: 'The process is still fully root', why: 'uid 10001 is not root; only the group is.' },
              { id: 'c', label: 'gid 0 is harmless and always ignored', why: 'Group permissions apply like any other; files owned by group 0 with g+w are writable.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[2] = el }} className="rung" aria-labelledby="p2">
          <h2 id="p2"><span className="rung-tag">L2</span> Practitioner: image, run time, pipeline</h2>
          <p>
            The controls live in three places. Image: base pinned by digest, non-root user, health check. Run time: read-only
            root, dropped capabilities, memory and PID limits, log rotation, a bounded restart policy. All applied and checked:
          </p>
          <Recorded title="Running with limits" env={ENV} text={rec('02-run-limits')} />
          <p>
            Pipeline: an <T id="sbom">SBOM</T>, the list of every package in the image, generated at build time:
          </p>
          <Recorded title="SBOM at build time" env={ENV} text={rec('03-sbom')} />
          <p className="task">
            <b>Your task:</b> in the lab, review the <i>after</i> image in all three places (image, run time, pipeline).{' '}
            {proved.has(2) && <b className="done">Done: 8 of 10; the group and scanning are still open.</b>}
          </p>
        </section>

        <section ref={(el) => { sections.current[3] = el }} className="rung" aria-labelledby="p3">
          <h2 id="p3"><span className="rung-tag">L3</span> Production: make it a gate, not a meeting</h2>
          <ul>
            <li><b>Scan in CI</b> against the image or its SBOM. For example <code>docker scout cves</code> lists the CVEs it finds, and <code>--exit-code</code> makes it fail the build. Not recorded here: it needs an online vulnerability database.</li>
            <li><b>Ship the SBOM with the image</b> (<code>--sbom=true</code> on a push attaches it as an attestation), so "are we affected by CVE-X?" is a query, not an investigation.</li>
            <li><b>Rotate logs by default</b>: json-file's <code>max-size</code> defaults to unlimited.</li>
            <li><b>Rebuild on a schedule</b> and bump the digest pin with a bot; the review is only true for the day it ran.</li>
          </ul>
          <Check
            question="A critical OpenSSL CVE is announced. Which artefact answers fastest whether Tally is affected?"
            onPass={() => prove(3)}
            options={[
              { id: 'a', label: 'The SBOM stored for each released image', correct: true, why: 'Recorded: the SBOM lists openssl among 107 packages; search it per release.' },
              { id: 'b', label: 'The Dockerfile', why: 'It does not list what the base image contains.' },
              { id: 'c', label: 'docker ps on production', why: 'Shows what runs, not what is inside.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[4] = el }} className="rung" aria-labelledby="p4">
          <h2 id="p4"><span className="rung-tag">L4</span> Senior: hand-off to an orchestrator</h2>
          <p>
            Switch to <b>Under the hood</b>. On Kubernetes, the run-time half moves into the pod spec: <code>securityContext</code>{' '}
            (<code>runAsUser</code>, <code>readOnlyRootFilesystem</code>, <code>allowPrivilegeEscalation</code>,{' '}
            <code>capabilities</code>) and <code>resources</code> limits; restarts and health become the kubelet's job, through
            probes. What carries over is the image's behaviour: an image that already runs non-root, read-only and without
            capabilities needs no exceptions there. A future Kubernetes module will cover the platform side.
          </p>
          <Check
            question="Which of these must be fixed in the image, because no run-time setting can fix it?"
            onPass={() => prove(4)}
            options={[
              { id: 'a', label: 'The app writes to /app/cache at startup, so it fails with a read-only root', correct: true, why: 'Make it write to a tmpfs or volume path; the platform can only allow or refuse writes.' },
              { id: 'b', label: 'No memory limit', why: 'Set at run time (docker run, compose, pod spec).' },
              { id: 'c', label: 'No log rotation', why: 'A logging-driver setting at run time.' },
            ]}
          />
          <details className="interview">
            <summary>Interview: “Walk me through your production checklist for a container image.”</summary>
            <p>
              Image: minimal base pinned by digest and rebuilt regularly, multi-stage build, no secrets, non-root user with its
              own group, a health check. Run time: read-only root, drop all capabilities, no-new-privileges, memory/CPU/PID
              limits, log rotation, bounded restarts. Pipeline: SBOM, scan with a failing threshold, signed or digest-referenced
              deploys.
            </p>
            <p><i>Follow-up:</i> “How do you prove it?” Show the inspect output and the SBOM from CI, not the Dockerfile.</p>
          </details>
        </section>

        <p className="draft-note">Draft · technical review pending. Image, run-time and SBOM evidence recorded on Docker 29.10.2; vulnerability scanning and the Kubernetes fields are described from the docs, not recorded.</p>
      </article>

      <div className="bench-instrument">
        <ReadinessLab side={side} onSide={setSide} where={where} onWhere={setWhere} locked={!answered} lens={lens} onLens={setLens} />
      </div>
    </div>
  )
}
