import { useRef, useState } from 'react'
import { Check } from '../../../src/engine/Check'
import type { LensId } from '../../../src/engine/Lens'
import { useUnitProgress } from '../../../src/engine/progress'
import { Recorded } from '../../../src/engine/Recorded'
import { RungRail, type Rung } from '../../../src/engine/RungRail'
import { StartupLab } from '../sims/startup-order/StartupLab'
import type { Wait } from '../sims/startup-order/model'
import { T } from './T'
import './unit.css'

const raw = import.meta.glob('../recorded/compose-startup/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const rec = (n: string) => raw[`../recorded/compose-startup/${n}.txt`]
const ENV = 'Docker 29.10.2 · Compose v5.8.1 · postgres:17-alpine · 2026-12-18'
const LENS_FOR: Record<Rung, LensId> = { 1: 'surface', 2: 'surface', 3: 'production', 4: 'internals' }

export default function StartupOrderUnit() {
  const [wait, setWaitRaw] = useState<Wait>('started')
  const [lens, setLens] = useState<LensId>('surface')
  const [rung, setRung] = useState<Rung>(1)
  const [answered, setAnswered] = useState(false)
  const [proved, prove] = useUnitProgress('docker/compose-startup-order')
  const sections = useRef<Record<Rung, HTMLElement | null>>({ 1: null, 2: null, 3: null, 4: null })

  // L2 task: find the setup where the api connects on its first try.
  const setWait = (w: Wait) => {
    setWaitRaw(w)
    if (w === 'healthy') prove(2)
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
        <p className="eyebrow">Docker · Compose</p>
        <h1>Not ready yet</h1>
        <div className="situation panel">
          <p>
            A new developer clones Tally and runs <code>docker compose up</code>. The API exits with "cannot reach db:5432".
            They run it again and it works. The compose file already says <code>depends_on: [db]</code>, so why did the API
            start before the database could take connections?
          </p>
        </div>

        <section ref={(el) => { sections.current[1] = el }} className="rung" aria-labelledby="s1">
          <h2 id="s1"><span className="rung-tag">L1</span> Basics: started is not ready</h2>
          <p>
            <T id="compose">Compose</T> starts services in dependency order. But Docker's docs say Compose "does not wait until
            a container is ready, only until it's running". Postgres takes a moment after its process starts before it
            accepts connections.
          </p>
          <Recorded
            title="depends_on alone"
            env={ENV}
            text={rec('01-depends-on')}
            predict="db is listed in depends_on. Will the api, which tries to connect once, succeed?"
          />
          <p>
            Here the db container shows exit 137 only because <code>--abort-on-container-exit</code> made Compose stop it when
            the api exited.
          </p>
          <Check
            question="What does depends_on: [db] guarantee?"
            onAnswer={() => setAnswered(true)}
            onPass={() => prove(1)}
            options={[
              { id: 'a', label: 'The db container has been started before api starts', correct: true, why: 'Order only. Recorded: api still could not reach db:5432.' },
              { id: 'b', label: 'Postgres accepts connections before api starts', why: 'That needs a health check and condition: service_healthy.' },
              { id: 'c', label: 'api restarts whenever db restarts', why: 'Only with the long form\'s restart: true, and only for Compose operations.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[2] = el }} className="rung" aria-labelledby="s2">
          <h2 id="s2"><span className="rung-tag">L2</span> Practitioner: wait for healthy</h2>
          <p>
            Give db a <T id="healthcheck">health check</T> that tests what the api needs (<code>pg_isready</code>), and make
            api wait for it:
          </p>
          <Recorded title="healthcheck + condition: service_healthy" env={ENV} text={rec('02-service-healthy')} />
          <p>
            The other long-form conditions are <code>service_started</code> (same as the short form) and{' '}
            <code>service_completed_successfully</code>, for one-off jobs such as database migrations that must finish first.
          </p>
          <p className="task">
            <b>Your task:</b> in the lab, find the setup in which the api connects on its first try.{' '}
            {proved.has(2) && <b className="done">Done: service_healthy.</b>}
          </p>
        </section>

        <section ref={(el) => { sections.current[3] = el }} className="rung" aria-labelledby="s3">
          <h2 id="s3"><span className="rung-tag">L3</span> Production: the app must cope anyway</h2>
          <p>
            Startup order only helps at <code>up</code>. Databases restart, fail over and get upgraded while the api keeps
            running, and platforms other than Compose may ignore <code>depends_on</code>. A restart policy hides the problem
            behind a crash loop:
          </p>
          <Recorded title="No wait, restart: on-failure" env={ENV} text={rec('03-restart')} />
          <p>
            Better: the app retries its connection with a back-off, logs one clear line while waiting, and reports itself
            unready meanwhile. Keep <code>service_healthy</code> for a clean local start.
          </p>
          <Check
            question="Tally's api waits for db with service_healthy. In production, Postgres restarts at 3 a.m. What happens?"
            onPass={() => prove(3)}
            options={[
              { id: 'a', label: 'Nothing in depends_on helps; the api must reconnect by itself (or crash and be restarted)', correct: true, why: 'depends_on is applied when Compose starts services, not when a dependency dies later.' },
              { id: 'b', label: 'Compose pauses the api until db is healthy again', why: 'Compose does not watch dependencies while services run.' },
              { id: 'c', label: 'Docker restarts the api because db became unhealthy', why: 'Health states are not wired to other containers\' restarts.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[4] = el }} className="rung" aria-labelledby="s4">
          <h2 id="s4"><span className="rung-tag">L4</span> Senior: health checks as signals</h2>
          <p>
            Switch to <b>Under the hood</b>. A health check moves a container through <code>starting</code>,{' '}
            <code>healthy</code> and <code>unhealthy</code>. Its settings (<code>interval</code>, <code>timeout</code>,{' '}
            <code>retries</code>, <code>start_period</code>, <code>start_interval</code>) trade detection speed against load
            and false alarms. A check that is too shallow (the port is open) says ready too early; one that is too deep
            (calls every downstream service) marks everything unhealthy when one dependency blinks.
          </p>
          <Check
            question="Your db health check is pg_isready. Migrations run in a separate one-off service. How should api wait?"
            onPass={() => prove(4)}
            options={[
              { id: 'a', label: 'db: service_healthy and migrate: service_completed_successfully', correct: true, why: 'Each condition matches what the dependency is: a server that becomes ready, a job that must finish.' },
              { id: 'b', label: 'migrate: service_healthy', why: 'A one-off job exits; it never stays healthy.' },
              { id: 'c', label: 'Add sleep 10 to the api command', why: 'A guess: too slow on fast machines, too short on slow ones.' },
            ]}
          />
          <details className="interview">
            <summary>Interview: “The api sometimes fails on docker compose up. How do you fix it?”</summary>
            <p>
              depends_on only orders starts. Add a health check on the database and <code>condition: service_healthy</code>,
              and make the app retry its connection with a back-off, because readiness can also be lost after startup.
            </p>
            <p><i>Follow-up:</i> “Does Docker restart an unhealthy container?” Not by itself: Docker Engine reports the status; the restart policy reacts to the process exiting.</p>
          </details>
        </section>

        <p className="draft-note">Draft · technical review pending. Recorded with Compose v5.8.1 and postgres:17-alpine; the time Postgres needs before accepting connections varies by machine.</p>
      </article>

      <div className="bench-instrument">
        <StartupLab wait={wait} onChange={setWait} locked={!answered} lens={lens} onLens={setLens} />
      </div>
    </div>
  )
}
