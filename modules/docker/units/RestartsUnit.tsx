import { useRef, useState } from 'react'
import { Check } from '../../../src/engine/Check'
import type { LensId } from '../../../src/engine/Lens'
import { useUnitProgress } from '../../../src/engine/progress'
import { Recorded } from '../../../src/engine/Recorded'
import { RungRail, type Rung } from '../../../src/engine/RungRail'
import type { Behaviour, Policy } from '../sims/restart-timeline/model'
import { RestartLab } from '../sims/restart-timeline/RestartLab'
import { T } from './T'
import './unit.css'

const raw = import.meta.glob('../recorded/restarts/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const rec = (n: string) => raw[`../recorded/restarts/${n}.txt`]
const ENV = 'Docker 29.10.2 · 2026-12-18'
const LENS_FOR: Record<Rung, LensId> = { 1: 'surface', 2: 'surface', 3: 'production', 4: 'internals' }

export default function RestartsUnit() {
  const [cfg, setCfgRaw] = useState<{ policy: Policy; behaviour: Behaviour; stop: boolean }>({ policy: 'always', behaviour: 'crash', stop: false })
  const [lens, setLens] = useState<LensId>('surface')
  const [rung, setRung] = useState<Rung>(1)
  const [answered, setAnswered] = useState(false)
  const [proved, prove] = useUnitProgress('docker/exit-codes-restarts')
  const sections = useRef<Record<Rung, HTMLElement | null>>({ 1: null, 2: null, 3: null, 4: null })

  // L2 task: the crashing worker retries a few times, then stays down so someone can look.
  const setCfg = (c: typeof cfg) => {
    setCfgRaw(c)
    if (c.behaviour === 'crash' && c.policy === 'on-failure:3' && !c.stop) prove(2)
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
        <p className="eyebrow">Docker · Running &amp; stopping</p>
        <h1>Restart loops</h1>
        <div className="situation panel">
          <p>
            Monday morning. <code>tally-worker</code> runs with <code>--restart always</code>, and <code>docker ps</code> shows{' '}
            <i>Restarting (1) 3 seconds ago</i>. It has been crashing and coming back all night. No report was generated, and
            the dashboard was green because the container "exists". What is it doing, and how should it have behaved?
          </p>
        </div>

        <section ref={(el) => { sections.current[1] = el }} className="rung" aria-labelledby="r1">
          <h2 id="r1"><span className="rung-tag">L1</span> Basics: exit codes and restart policies</h2>
          <p>
            Every container ends with an <T id="exit-code">exit code</T>: 0 for success, anything else for failure. 137 means it was
            killed (128 + SIGKILL's number 9). The <a href="#/docker/pid1-and-signals">shutdown unit</a> covers 143 and the
            stop timeout. Three containers, three endings:
          </p>
          <Recorded title="Success, a crash, a kill" env={ENV} text={rec('01-exit-codes')} />
          <p>A <T id="restart-policy">restart policy</T> tells Docker what to do when the container stops:</p>
          <div className="table-wrap">
            <table className="landscape">
              <thead><tr><th scope="col">--restart</th><th scope="col">Restarts the container when…</th></tr></thead>
              <tbody>
                <tr><td><code>no</code> (default)</td><td>never</td></tr>
                <tr><td><code>on-failure[:N]</code></td><td>it exits with a non-zero code; at most N times if given</td></tr>
                <tr><td><code>always</code></td><td>it stops for any reason. Stopped by hand: only after a daemon restart or a manual start</td></tr>
                <tr><td><code>unless-stopped</code></td><td>like <code>always</code>, but a manually stopped container stays stopped even after a daemon restart</td></tr>
              </tbody>
            </table>
          </div>
          <Check
            question="The worker finishes the night's imports and exits with code 0. It runs with --restart on-failure. What happens?"
            onAnswer={() => setAnswered(true)}
            onPass={() => prove(1)}
            options={[
              { id: 'a', label: 'It is restarted, because it stopped', why: 'That is always. on-failure only reacts to a non-zero exit code.' },
              { id: 'b', label: 'It stays exited with code 0', correct: true, why: 'Recorded: RestartCount=0, Exited (0). Exit 0 tells Docker the work is done.' },
              { id: 'c', label: 'It is restarted once, to check', why: 'There is no such check. Docker only looks at the exit code.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[2] = el }} className="rung" aria-labelledby="r2">
          <h2 id="r2"><span className="rung-tag">L2</span> Practitioner: diagnose a crash loop</h2>
          <p>Three commands tell the story. First, how many times and with what code:</p>
          <Recorded title="30 seconds into the loop" env={ENV} text={rec('02-loop-status')} />
          <p>
            Then the logs. A restarted container is the <i>same</i> container, so <code>docker logs</code> shows every run's
            output in one stream. The cause is printed nine times:
          </p>
          <Recorded
            title="Every run's output"
            env={ENV}
            text={rec('04-loop-logs')}
            predict="Restarts start right away and the worker dies in about 0.2 s. How far apart will the log lines be?"
          />
          <p>
            The gaps grow: Docker waits longer before each restart (100 ms, doubling) so a crashing container does not flood
            the host. <code>docker events</code> shows it exactly:
          </p>
          <Recorded title="Start and die events with the wait before each restart" env={ENV} text={rec('03-loop-events')} />
          <p>
            Here the cause is not Docker. The worker picks up the same broken import every time it starts, so every restart
            fails the same way. Restarting can't fix that, and it hides the failure behind a container that looks alive.
          </p>
          <p className="task">
            <b>Your task:</b> in the lab, keep the crashing worker and choose a policy that retries a few times (in case the
            failure was temporary) and then leaves it stopped, with its exit code and logs, for someone to look at.{' '}
            {proved.has(2) && <b className="done">Done: three retries, then Exited (1).</b>}
          </p>
          <p>
            And the real fix is in the worker: move the bad file aside, log it, and carry on with the next import. A crash should
            mean "I cannot continue", not "one input was bad".
          </p>
        </section>

        <section ref={(el) => { sections.current[3] = el }} className="rung" aria-labelledby="r3">
          <h2 id="r3"><span className="rung-tag">L3</span> Production: what keeps a container alive, and what doesn't</h2>
          <ul>
            <li>
              <b>Alert on restarts, not on existence.</b> A crash-looping container exists and is "up" for a fraction of each
              cycle. Watch <code>RestartCount</code>, the <code>die</code> events, or the exit code.
            </li>
            <li>
              <b>A <T id="healthcheck">health check</T> only reports.</b> Switch to the Production lens: a container failing every check
              is marked <i>unhealthy</i> and keeps running, with <code>RestartCount=0</code>, even under{' '}
              <code>--restart always</code>.
            </li>
            <li>
              <b><code>docker stop</code> ends a loop.</b> A manually stopped container is not restarted, until the daemon
              restarts (<code>always</code>) or never (<code>unless-stopped</code>).
            </li>
            <li>
              <b><code>--rm</code> and restart policies don't mix:</b>
            </li>
          </ul>
          <Recorded title="--rm with --restart" env={ENV} text={rec('07-rm-restart')} />
          <Check
            question="The API container has a HEALTHCHECK and --restart always. At 02:00 it starts failing health checks but the process stays up. What does Docker Engine do?"
            onPass={() => prove(3)}
            options={[
              { id: 'a', label: 'Restarts it after 3 failed checks', why: 'Recorded: unhealthy, FailingStreak=7, RestartCount=0. The restart policy only reacts to the container exiting.' },
              { id: 'b', label: 'Marks it unhealthy and keeps it running; something else must act', correct: true, why: 'Health is reported in docker ps and inspect, and as an event. An orchestrator or your monitoring has to react.' },
              { id: 'c', label: 'Stops it and leaves it stopped', why: 'Nothing stops it. The app keeps running and keeps failing its checks.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[4] = el }} className="rung" aria-labelledby="r4">
          <h2 id="r4"><span className="rung-tag">L4</span> Senior: backoff, the 10-second rule, and designing exit codes</h2>
          <p>
            Switch to <b>Under the hood</b>. The doubling delay resets once a container has stayed up for 10 seconds: Docker
            counts that as a successful start. A worker that crashes after 15 s of work therefore restarts after 100 ms every
            time, and never backs off. Try it in the lab.
          </p>
          <p>
            Exit codes are an interface you design. <code>on-failure</code> treats 0 as "done, leave me" and anything else as
            "try again". A worker that exits 1 for a bad input file asks to be retried with the same file. Separate "this input
            is bad" (handle it, keep running or exit 0) from "I am broken" (exit non-zero).
          </p>
          <Check
            question="A worker crashes 15 seconds into each run (exit 1) under --restart always. Over an hour, roughly how often does it restart?"
            onPass={() => prove(4)}
            options={[
              { id: 'a', label: 'Rarely: the backoff grows to a minute between attempts', why: 'Each run lasted over 10 s, so each counts as a successful start and the delay resets to 100 ms.' },
              { id: 'b', label: 'About every 15 seconds, all hour', correct: true, why: 'Runs of 10 s or more reset the backoff. So about 240 restarts an hour, each redoing 15 s of work.' },
              { id: 'c', label: 'Never: always gives up after 10 tries', why: 'Only on-failure:N has a limit.' },
            ]}
          />
          <details className="interview">
            <summary>Interview: “A container keeps restarting. How do you find out why?”</summary>
            <p>
              <code>docker ps -a</code> for the status and last exit code; <code>docker inspect</code> for ExitCode, OOMKilled,
              RestartCount, StartedAt and FinishedAt; <code>docker logs</code> (all runs of the container); <code>docker events</code>{' '}
              for the start/die timeline. Then interpret the code: 1 is the app's choice, 137 a SIGKILL (out of memory or a stop
              timeout), 125 to 127 Docker could not start it.
            </p>
            <p><i>Follow-up:</i> “Would you just raise the restart limit?” No. Restarts hide the cause and repeat the damage; fix the cause or let it stay down and alert.</p>
          </details>
          <details className="interview">
            <summary>Interview: “always vs unless-stopped?”</summary>
            <p>Both restart on any exit. The difference is a container you stopped by hand: always brings it back when the daemon restarts; unless-stopped leaves it stopped.</p>
          </details>
        </section>

        <p className="draft-note">Draft · technical review pending. Recorded cases in the lab are marked; the others follow the documented rules and the recorded backoff.</p>
      </article>

      <div className="bench-instrument">
        <RestartLab {...cfg} onChange={setCfg} locked={!answered} lens={lens} onLens={setLens} />
      </div>
    </div>
  )
}
