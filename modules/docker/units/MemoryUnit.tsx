import { useRef, useState } from 'react'
import { Check } from '../../../src/engine/Check'
import type { LensId } from '../../../src/engine/Lens'
import { useUnitProgress } from '../../../src/engine/progress'
import { Recorded } from '../../../src/engine/Recorded'
import { RungRail, type Rung } from '../../../src/engine/RungRail'
import { MemoryLab } from '../sims/memory-limit/MemoryLab'
import { run, type Run } from '../sims/memory-limit/model'
import { T } from './T'
import './unit.css'

const raw = import.meta.glob('../recorded/memory/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const rec = (n: string) => raw[`../recorded/memory/${n}.txt`]
const ENV = 'Docker 29.10.2 · cgroup v1 · 2026-12-18'
const LENS_FOR: Record<Rung, LensId> = { 1: 'surface', 2: 'surface', 3: 'production', 4: 'internals' }

export default function MemoryUnit() {
  const [cfg, setCfgRaw] = useState<Run>({ limit: 64, csv: 200, mode: 'pid1' })
  const [lens, setLens] = useState<LensId>('surface')
  const [rung, setRung] = useState<Rung>(1)
  const [answered, setAnswered] = useState(false)
  const [proved, prove] = useUnitProgress('docker/memory-limits')
  const sections = useRef<Record<Rung, HTMLElement | null>>({ 1: null, 2: null, 3: null, 4: null })

  // L2 task: tonight's 200 MB import completes, and the container still has a limit.
  const setCfg = (c: Run) => {
    setCfgRaw(c)
    if (c.csv >= 200 && c.limit !== null && !run(c).killed) prove(2)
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
        <p className="eyebrow">Docker · Resources &amp; limits</p>
        <h1>Killed without a word</h1>
        <div className="situation panel">
          <p>
            Tonight's customer CSV is bigger than usual. <code>tally-worker</code>, limited to 64 MB, starts the import, logs
            its progress, and then stops. Exit code 137. No exception, no stack trace, no "out of memory" line. Last week's
            smaller file went through fine.
          </p>
        </div>

        <section ref={(el) => { sections.current[1] = el }} className="rung" aria-labelledby="m1">
          <h2 id="m1"><span className="rung-tag">L1</span> Basics: what a memory limit does</h2>
          <p>
            <code>docker run -m 64m</code> writes a limit into the container's <T id="cgroup" />. The app is not told about it
            and does not use less memory because of it. When the container's memory reaches the limit, the kernel first tries
            to free memory it can drop (cached file data), and if that is not enough it kills a process in the container,
            with SIGKILL. A killed process cannot log anything.
          </p>
          <Recorded
            title="The import under a 64 MB limit"
            env={ENV}
            text={rec('01-pid1-oom')}
            predict="The import loads 10 MB at a time under a 64 MB limit. How far will it get, and what will docker inspect report?"
          />
          <p>
            50 MB loaded, then nothing. The only trace is in <code>docker inspect</code>: exit 137 (128 + SIGKILL) and{' '}
            <code>OOMKilled=true</code>. ("OOM" is out of memory.) The Python process itself takes about 4 MB, so the 6th chunk
            would have crossed 64.
          </p>
          <Check
            question="A container exits with 137. What tells you whether memory was the reason?"
            onAnswer={() => setAnswered(true)}
            onPass={() => prove(1)}
            options={[
              { id: 'a', label: 'The exit code: 137 always means out of memory', why: '137 means SIGKILL from anyone: also docker kill, or docker stop after its timeout.' },
              { id: 'b', label: 'OOMKilled in docker inspect', correct: true, why: 'It is set when the kernel\'s OOM killer killed a process in the container. 137 alone only says "SIGKILL".' },
              { id: 'c', label: 'The last line of the logs', why: 'A process killed with SIGKILL gets no chance to write anything.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[2] = el }} className="rung" aria-labelledby="m2">
          <h2 id="m2"><span className="rung-tag">L2</span> Practitioner: who gets killed, and how to fix it</h2>
          <p>
            The kernel kills <i>a</i> process in the container, not necessarily the main one. Many workers run each job in a
            child process:
          </p>
          <Recorded
            title="The import runs in a child process"
            env={ENV}
            text={rec('02-child-oom')}
            predict="Same import, same limit, but in a child process. Will the container still be running? What will OOMKilled say?"
          />
          <p>
            The container is up and its exit code is 0, but <code>OOMKilled=true</code>: it means "some process in this container
            was OOM-killed", not "the container died". The main process saw return code -9 (killed by signal 9). If it only
            logs "worker failed" and moves on, the import silently never happens.
          </p>
          <p className="task">
            <b>Your task:</b> tonight's CSV is 200 MB. In the lab, make the import finish while keeping a limit on the container.{' '}
            {proved.has(2) && <b className="done">Done: it fits, with a limit still in place.</b>}
          </p>
          <p>
            Raising the limit works when you know the real peak. The better fix is in the code: stream the CSV in batches
            instead of loading it whole, so memory no longer grows with the file. Use <code>--memory-swap</code> equal to{' '}
            <code>-m</code> (as in these recordings) when you want no swap at all.
          </p>
        </section>

        <section ref={(el) => { sections.current[3] = el }} className="rung" aria-labelledby="m3">
          <h2 id="m3"><span className="rung-tag">L3</span> Production: reading memory numbers correctly</h2>
          <ul>
            <li>
              <b>No limit is the default.</b> Without <code>-m</code>, the container's cgroup has no limit of its own
              (9223372036854771712 below means "unlimited"). One leaking container can then exhaust the host, and the host's
              OOM killer chooses among <i>all</i> processes.
            </li>
            <li>
              <b>Don't switch the killer off.</b> Docker's docs warn against <code>--oom-kill-disable</code> and{' '}
              <code>--oom-score-adj</code> to dodge kills; disable it only on a container that also has <code>-m</code>.
            </li>
            <li>
              <b>The app does not see the limit.</b> <code>/proc/meminfo</code> inside a 64 MB container showed the host's
              32 GB. Runtimes that size heaps or worker pools from total memory need to be told the limit.
            </li>
            <li>
              <b>Page cache counts but is reclaimable.</b> Switch to the Production lens: writing a 200 MB file filled the
              cgroup's counter to the limit, nothing was killed, and <code>docker stats</code> left the cache out.
            </li>
          </ul>
          <Recorded title="What the app sees vs the limit" env={ENV} text={rec('04-what-app-sees')} />
          <Recorded title="docker stats for a process holding 30 MB" env={ENV} text={rec('05-stats')} />
          <Check
            question="Monitoring shows the API container's cgroup memory usage at 99% of its limit all day, yet it is never OOM-killed and docker stats shows 40%. What is going on?"
            onPass={() => prove(3)}
            options={[
              { id: 'a', label: 'The limit is not enforced', why: 'It is enforced; the import recording was killed at it.' },
              { id: 'b', label: 'Most of the usage is page cache, which the kernel reclaims before it kills anything', correct: true, why: 'The raw counter includes file cache; docker stats subtracts it. Alert on the working set or on OOM kills, not on the raw number.' },
              { id: 'c', label: 'docker stats is broken', why: 'It deliberately leaves out reclaimable cache. Both numbers are correct; they measure different things.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[4] = el }} className="rung" aria-labelledby="m4">
          <h2 id="m4"><span className="rung-tag">L4</span> Senior: cgroup v1 vs v2, and choosing limits</h2>
          <p>
            These recordings run on cgroup v1, where the limit is <code>memory.limit_in_bytes</code> and the breakdown is in{' '}
            <code>memory.stat</code> (<code>cache</code>, <code>rss</code>). Current distributions use cgroup v2, where the
            equivalent hard limit is <code>memory.max</code>. v2 adds <code>memory.high</code>, a soft limit that slows the cgroup down
            with reclaim instead of killing, and <code>memory.events</code>, which counts <code>oom</code> and{' '}
            <code>oom_kill</code>, so kills can be seen without inspecting every container. <code>docker stats</code> subtracts
            the cache (<code>total_inactive_file</code> on v1, <code>inactive_file</code> on v2) from usage.
          </p>
          <p>
            Choosing a limit: measure the peak working set under real load (largest file, busiest hour), add headroom, and make
            memory use bounded by design (batches, streaming, a fixed worker count) so the limit is a safety net, not a guess.
          </p>
          <Check
            question="The worker runs imports in child processes. Nightly imports are sometimes missing, the container never restarts, and docker inspect shows OOMKilled=true. What is the full explanation?"
            onPass={() => prove(4)}
            options={[
              { id: 'a', label: 'Docker restarted the container quietly', why: 'RestartCount would rise and the container would have exited. It is still running.' },
              { id: 'b', label: 'The OOM killer killed a child import process; the main process survived and the job was lost', correct: true, why: 'OOMKilled covers any process in the container. Check the parent\'s handling of a -9 return code and bound the import\'s memory.' },
              { id: 'c', label: 'OOMKilled is a false alarm when the container is running', why: 'It is accurate: a process was killed. It just was not PID 1.' },
            ]}
          />
          <details className="interview">
            <summary>Interview: “What happens when a container hits its memory limit?”</summary>
            <p>
              The kernel charges the container's memory, including page cache, to its cgroup. At the limit it reclaims what it
              can (clean cache); if that is not enough it OOM-kills a process in that cgroup, chosen by the kernel, not
              necessarily PID 1. If PID 1 dies the container exits with 137 and OOMKilled=true; if a child dies, the container may
              keep running with OOMKilled=true.
            </p>
            <p><i>Follow-up:</i> “The app has a try/except for MemoryError. Why didn't it fire?” The process is killed by SIGKILL; it never gets an exception.</p>
            <p><i>Follow-up:</i> “Why does usage look full but nothing dies?” Reclaimable page cache. Look at working set and OOM events.</p>
          </details>
        </section>

        <p className="draft-note">Draft · technical review pending. Recorded on Docker 29.10.2 with cgroup v1; cgroup v2 file names come from the kernel documentation.</p>
      </article>

      <div className="bench-instrument">
        <MemoryLab cfg={cfg} onChange={setCfg} locked={!answered} lens={lens} onLens={setLens} />
      </div>
    </div>
  )
}
