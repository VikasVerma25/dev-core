import { useRef, useState } from 'react'
import { Check } from '../../../src/engine/Check'
import type { LensId } from '../../../src/engine/Lens'
import { useUnitProgress } from '../../../src/engine/progress'
import { RungRail, type Rung } from '../../../src/engine/RungRail'
import type { StopConfig } from '../sims/stop-timeline/model'
import { stop } from '../sims/stop-timeline/model'
import { StopLab } from '../sims/stop-timeline/StopLab'
import { T } from './T'
import './unit.css'

const START: StopConfig = { form: 'exec', base: 'debian', handler: false, init: false, timeout: 10 }
const LENS_FOR: Record<Rung, LensId> = { 1: 'surface', 2: 'surface', 3: 'production', 4: 'internals' }

const HANDLER = `import signal, sys

def shutdown(signum, frame):
    finish_current_import()   # flush, commit, close connections
    sys.exit(0)

signal.signal(signal.SIGTERM, shutdown)`

export default function Pid1Unit() {
  const [config, setConfigRaw] = useState(START)
  const [lens, setLens] = useState<LensId>('surface')
  const [rung, setRung] = useState<Rung>(1)
  const [answered, setAnswered] = useState(false)
  const [proved, prove] = useUnitProgress('docker/pid1-and-signals')
  const sections = useRef<Record<Rung, HTMLElement | null>>({ 1: null, 2: null, 3: null, 4: null })

  // L2 task: on the Debian image, get the app's own shutdown code to run.
  const setConfig = (c: StopConfig) => {
    setConfigRaw(c)
    if (c.base === 'debian' && stop(c).graceful) prove(2)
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
        <h1>The 10-second shutdown</h1>
        <div className="situation panel">
          <p>
            Every Tally deploy replaces the worker containers one by one, and every replacement hangs for about ten seconds.
            Worse: CSV imports that were running are left half-written. Nobody changed the code. In the{' '}
            <a href="#/docker/orientation">first unit</a>, <code>docker stop</code> ended Tally with exit code 137. The
            recordings in this unit time it: 10 seconds, every time.
          </p>
        </div>

        <section ref={(el) => { sections.current[1] = el }} className="rung" aria-labelledby="p1">
          <h2 id="p1"><span className="rung-tag">L1</span> Basics: how docker stop works</h2>
          <p>
            <code>docker stop</code> is polite first and forceful second. It sends the main process a{' '}
            <T id="signal">signal</T> called <b>SIGTERM</b> ("please shut down"), waits up to 10 seconds, and if the process
            is still alive sends <b>SIGKILL</b>, which ends it immediately with no chance to clean up.
          </p>
          <p>
            The main process is the container's <T id="pid-1" />. How it ended shows in its <T id="exit-code">exit code</T>:
            0 is a clean exit, 137 means it was killed by SIGKILL, 143 means SIGTERM ended it.
          </p>
          <Check
            question="Tally's worker runs as CMD [&quot;python&quot;, &quot;app.py&quot;] and has no special shutdown code. What happens on docker stop?"
            onAnswer={() => setAnswered(true)}
            onPass={() => prove(1)}
            options={[
              { id: 'a', label: 'Python receives SIGTERM and exits right away', why: 'That is what happens on your laptop. As PID 1 in a container, the rules change. Press ▶ in the lab.' },
              { id: 'b', label: 'Nothing happens for 10 seconds, then it is killed (exit 137)', correct: true, why: 'As PID 1 without a SIGTERM handler, the signal is ignored. Docker waits out the timeout and sends SIGKILL.' },
              { id: 'c', label: 'It never stops', why: 'SIGKILL cannot be ignored, even by PID 1 (it comes from outside the container).' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[2] = el }} className="rung" aria-labelledby="p2">
          <h2 id="p2"><span className="rung-tag">L2</span> Practitioner: make Tally stop cleanly</h2>
          <p className="task">
            <b>Your task:</b> in the lab, keep the Debian image (<code>python:3.12-slim</code>) and change the setup until the
            worker's own shutdown code runs.{' '}
            {proved.has(2) && <b className="done">Done: the shutdown code ran.</b>}
          </p>
          <p>Three tools, and they combine differently than you might expect:</p>
          <ul>
            <li>
              <b>Exec form</b> <code>CMD ["python", "app.py"]</code> starts your app directly. <b>Shell form</b>{' '}
              <code>CMD python app.py</code> starts <code>/bin/sh -c "python app.py"</code>, and on Debian-based images{' '}
              <code>sh</code> stays in front of your app.
            </li>
            <li>
              <b>Handle SIGTERM</b> in the app, so it finishes work and exits:
              <pre className="code">{HANDLER}</pre>
            </li>
            <li>
              <b><T id="init-process">--init</T></b> runs a tiny init as PID 1 that forwards signals to your app.
            </li>
          </ul>
          <details>
            <summary>Hint</summary>
            Exec form plus a SIGTERM handler works. <code>--init</code> alone makes stopping fast, but look closely at whether
            the shutdown code runs.
          </details>
        </section>

        <section ref={(el) => { sections.current[3] = el }} className="rung" aria-labelledby="p3">
          <h2 id="p3"><span className="rung-tag">L3</span> Production: timeouts, deploys and long jobs</h2>
          <p>
            Switch to the <b>Production</b> lens. During a rolling deploy each old container must stop before (or while) a
            new one takes over, so a 10-second hang per container adds up, and every killed worker loses its in-progress work.
          </p>
          <ul>
            <li>
              The grace period is configurable: <code>docker stop -t 30</code>, <code>docker run --stop-timeout</code>, or{' '}
              <code>stop_grace_period</code> in Compose. Windows containers default to 30 seconds instead of 10.
            </li>
            <li>
              Some apps expect a different signal: the official nginx image, for example, declares SIGQUIT (checked with <code>docker image inspect</code> on Docker 29). Set it with{' '}
              <code>STOPSIGNAL</code> in the Dockerfile or <code>--stop-signal</code>.
            </li>
            <li>
              A handler that needs longer than the timeout is still killed. Long jobs need either a longer grace period or
              work that can be resumed.
            </li>
          </ul>
          <Check
            question="The worker now handles SIGTERM, but finishing an import can take 25 seconds. Deploys still corrupt imports. Why?"
            onPass={() => prove(3)}
            options={[
              { id: 'a', label: 'The handler is not registered', why: 'If it were missing, the container would hang 10 s and die with 137 every time, even for short imports.' },
              { id: 'b', label: 'Docker kills it after the 10-second grace period, mid-import', correct: true, why: 'SIGKILL arrives at the timeout no matter what the handler is doing. Raise the stop timeout above the longest job, or make jobs resumable.' },
              { id: 'c', label: 'SIGTERM arrives too late', why: 'SIGTERM is sent immediately. The problem is the deadline after it.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[4] = el }} className="rung" aria-labelledby="p4">
          <h2 id="p4"><span className="rung-tag">L4</span> Senior: why PID 1 is special</h2>
          <p>
            Switch to <b>Under the hood</b>. A container gets its own PID namespace, and your app becomes PID 1 in it. Linux
            protects init processes: a signal reaches PID 1 only if PID 1 has installed a handler for it. That holds for
            signals sent from outside the container too, such as <code>docker stop</code>'s SIGTERM; only SIGKILL and
            SIGSTOP from outside always get through. Everyday programs rely on
            the <i>default</i> action of SIGTERM (terminate) and never install a handler, so as PID 1 they ignore it.
          </p>
          <p>
            Shell form adds a second trap. Many shells replace themselves with the last command (busybox on Alpine does), but
            Debian patches its <code>dash</code> not to, so <code>sh</code> stays PID 1 and swallows the signal. The same
            Dockerfile behaves differently depending on the base image.
          </p>
          <p>
            And <code>--init</code> is not a cure-all: it forwards signals to its <i>direct</i> child only. With shell form on
            Debian, that child is <code>sh</code>, which dies at once (exit 143) and takes your app down without running its
            handler. Fast, but not graceful. PID 1 also has to collect finished child processes ("zombies"); an init does that
            for you.
          </p>
          <Check
            question="A teammate adds --init to fix slow stops. The Dockerfile uses CMD python app.py on python:3.12-slim. Stops are now instant. Is the import data safe?"
            onPass={() => prove(4)}
            options={[
              { id: 'a', label: 'Yes, init forwards SIGTERM so the handler runs', why: 'It forwards to its direct child, which is sh here, not Python.' },
              { id: 'b', label: 'No: sh gets SIGTERM and dies, killing Python before its handler runs', correct: true, why: 'Exit 143 in 0 s, with no shutdown log line. Recorded on Docker 29. Use exec form.' },
            ]}
          />
          <details className="interview">
            <summary>Interview: “Why does docker stop take 10 seconds for some containers?”</summary>
            <p>
              docker stop sends SIGTERM to PID 1 and waits (10 s by default) before SIGKILL. If PID 1 has no SIGTERM
              handler, the kernel ignores the signal because PID 1 gets no default signal actions in its namespace. Typical
              causes: the app never registers a handler, or shell-form CMD leaves sh as PID 1. Fixes: exec form, handle
              SIGTERM, or an init like --init/tini, and check the exit code: 137 means it was killed.
            </p>
            <p><i>Follow-up:</i> “Does --init alone make shutdown graceful?” Only if the app is its direct child and handles (or is fine with the default action of) SIGTERM.</p>
          </details>
          <details className="interview">
            <summary>Interview: “What do exit codes 137 and 143 mean?”</summary>
            <p>128 + signal number: 137 = SIGKILL (9), e.g. stop timeout or out-of-memory kill; 143 = SIGTERM (15), the process was terminated by the polite signal without handling it.</p>
          </details>
        </section>

        <p className="draft-note">Draft · technical review pending. All seven setups in the lab that show "Matches a recording" were run on Docker 29.10.2.</p>
      </article>

      <div className="bench-instrument">
        <StopLab config={config} onConfig={setConfig} locked={!answered} lens={lens} onLens={setLens} />
      </div>
    </div>
  )
}
