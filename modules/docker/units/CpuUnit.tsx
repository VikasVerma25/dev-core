import { useRef, useState } from 'react'
import { Check } from '../../../src/engine/Check'
import type { LensId } from '../../../src/engine/Lens'
import { useUnitProgress } from '../../../src/engine/progress'
import { Recorded } from '../../../src/engine/Recorded'
import { RungRail, type Rung } from '../../../src/engine/RungRail'
import { CpuLab, type CpuCfg } from '../sims/cpu-throttle/CpuLab'
import { burst, spread } from '../sims/cpu-throttle/model'
import { T } from './T'
import './unit.css'

const raw = import.meta.glob('../recorded/cpu/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const rec = (n: string) => raw[`../recorded/cpu/${n}.txt`]
const ENV = 'Docker 29.10.2 · cgroup v1 · 2026-12-18'
const LENS_FOR: Record<Rung, LensId> = { 1: 'surface', 2: 'surface', 3: 'production', 4: 'internals' }

export default function CpuUnit() {
  const [cfg, setCfgRaw] = useState<CpuCfg>({ cpus: 0.5, burst: { workers: 2, cpuMs: 60 }, phase: 0 })
  const [lens, setLens] = useState<LensId>('surface')
  const [rung, setRung] = useState<Rung>(1)
  const [answered, setAnswered] = useState(false)
  const [proved, prove] = useUnitProgress('docker/cpu-limits')
  const sections = useRef<Record<Rung, HTMLElement | null>>({ 1: null, 2: null, 3: null, 4: null })

  // L2 task: keep a limit, and no arrival time makes the 2 x 60 ms request slower than without one.
  const setCfg = (c: CpuCfg) => {
    setCfgRaw(c)
    const b = { workers: 2, cpuMs: 60 }
    if (c.cpus !== null && c.burst.workers === 2 && c.burst.cpuMs === 60 && spread(c.cpus, b).max <= burst(null, b).wall) prove(2)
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
        <h1>Slow at low CPU</h1>
        <div className="situation panel">
          <p>
            Tally's report page fans out to two worker processes that each crunch numbers for about 60 ms. After ops added{' '}
            <code>--cpus 0.5</code> "to be safe", the page takes 200 ms. The CPU dashboard shows the container at under 10%.
            How can a container that is 90% idle be too slow?
          </p>
        </div>

        <section ref={(el) => { sections.current[1] = el }} className="rung" aria-labelledby="c1">
          <h2 id="c1"><span className="rung-tag">L1</span> Basics: --cpus is a time budget, not a number of cores</h2>
          <p>
            <code>--cpus 0.5</code> does not give the container half a core. It writes a budget into its <T id="cgroup" />:
            every 100 ms <i>period</i>, the container may use 50 ms of CPU time in total, spread over as many cores as it likes.
            When the budget is spent, all its threads wait until the next period. That wait is called <b>throttling</b>.
          </p>
          <Recorded title="What --cpus 0.5 writes (cgroup v1: quota and period in µs)" env={ENV} text={rec('01-what-app-sees').split('\n').slice(0, 3).join('\n')} />
          <Check
            question="A container with --cpus 0.5 runs two busy threads on a machine with many idle cores. What happens in each 100 ms period?"
            onAnswer={() => setAnswered(true)}
            onPass={() => prove(1)}
            options={[
              { id: 'a', label: 'Each thread gets half a core for the whole period', why: 'The budget is not split per thread or per core. Both threads run at full speed until it is gone.' },
              { id: 'b', label: 'Both run at full speed for 25 ms, then both wait 75 ms', correct: true, why: 'Two threads spend 50 ms of budget in 25 ms of wall time, then the container is throttled until the next period.' },
              { id: 'c', label: 'One thread runs, the other waits for the whole period', why: 'Both can run in parallel; the limit is total CPU time per period.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[2] = el }} className="rung" aria-labelledby="c2">
          <h2 id="c2"><span className="rung-tag">L2</span> Practitioner: measure it</h2>
          <p>The report request, recorded 20 times at one request per second, with three settings:</p>
          <Recorded
            title="No limit"
            env={ENV}
            text={rec('02-burst-nolimit')}
          />
          <Recorded
            title="--cpus 1"
            env={ENV}
            text={rec('03-burst-cpus1')}
            predict="With --cpus 1, the 2 x 60 ms request needs 120 ms of CPU but only 100 ms of budget fits in a period. How long will it take?"
          />
          <Recorded title="--cpus 0.5" env={ENV} text={rec('04-burst-cpus05')} />
          <p>
            60 ms, then 100, then 200: the same work, 3.3 times slower, at an average use of 0.12 CPUs.{' '}
            <code>nr_throttled</code> counts the periods in which the container hit its budget. How much a request suffers
            depends on where in the period it arrives; in these runs it was usually close to the worst case.
          </p>
          <p className="task">
            <b>Your task:</b> in the lab, keep a CPU limit but make sure the report request is never slower than without one,
            whatever moment it arrives.{' '}
            {proved.has(2) && <b className="done">Done: the budget covers the whole burst.</b>}
          </p>
        </section>

        <section ref={(el) => { sections.current[3] = el }} className="rung" aria-labelledby="c3">
          <h2 id="c3"><span className="rung-tag">L3</span> Production: why dashboards and apps get it wrong</h2>
          <ul>
            <li>
              <b>Averages hide it.</b> Switch to the Production lens: docker stats showed about 9% during the throttled run.
              Watch the throttling counters (<code>nr_throttled</code>, <code>throttled_time</code>; cgroup v2:{' '}
              <code>throttled_usec</code>) and latency percentiles, not average CPU.
            </li>
            <li>
              <b>The app does not see the budget.</b> With <code>--cpus 0.5</code>, <code>nproc</code> and Python's{' '}
              <code>os.cpu_count()</code> still reported 8. A pool sized from that starts 8 workers that burn the budget 8 times
              faster. Only <code>--cpuset-cpus</code> (pinning to specific cores) changed what the app saw.
            </li>
            <li>
              <b>Runtimes differ.</b> Go 1.25 and later size <code>GOMAXPROCS</code> from the cgroup CPU limit. Python's{' '}
              <code>os.cpu_count()</code> and <code>os.process_cpu_count()</code> ignore it; set the worker count yourself
              (or <code>PYTHON_CPU_COUNT</code> on 3.13+).
            </li>
          </ul>
          <Recorded title="What the app sees under each option" env={ENV} text={rec('01-what-app-sees')} />
          <Check
            question="A Python API under --cpus 1 starts a process pool with os.cpu_count() workers on a 16-core host. Under load, p99 latency is terrible but average CPU is below the limit. Best first fix?"
            onPass={() => prove(3)}
            options={[
              { id: 'a', label: 'Raise --cpus to 16', why: 'That removes the limit in practice. Fix the mismatch first.' },
              { id: 'b', label: 'Size the pool to the CPU budget (about 1–2 workers), not to os.cpu_count()', correct: true, why: '16 workers spend a 100 ms budget in about 6 ms, then all wait. Fewer workers spread the same budget over the period.' },
              { id: 'c', label: 'Pin it with --cpuset-cpus 0-15', why: 'Pinning to all 16 cores changes nothing; the quota still applies.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[4] = el }} className="rung" aria-labelledby="c4">
          <h2 id="c4"><span className="rung-tag">L4</span> Senior: quotas, shares and choosing limits</h2>
          <p>
            Switch to <b>Under the hood</b>. <code>--cpus 1.5</code> is shorthand for <code>--cpu-period=100000
            --cpu-quota=150000</code>. On cgroup v2 the pair lives in one file, <code>cpu.max</code> (<code>"150000 100000"</code>;
            the default is <code>"max 100000"</code>), and throttling shows in <code>cpu.stat</code>.
          </p>
          <p>
            A quota is a hard ceiling that applies even when the host is idle. <code>--cpu-shares</code> (cgroup v2: weight)
            is different: a relative priority that only matters when containers compete for busy CPUs. Choose quotas from the
            peak a request needs within one period, not from the daily average.
          </p>
          <Check
            question="Two containers on an otherwise idle 8-core host: A has --cpus 1, B has --cpu-shares 512 and no quota. Both try to use 4 cores. What do they get?"
            onPass={() => prove(4)}
            options={[
              { id: 'a', label: 'A is capped at 1 CPU of time per period; B gets the rest, because shares only matter under contention', correct: true, why: 'The quota is a hard ceiling. Shares are weights between competitors and limit nothing while cores are free.' },
              { id: 'b', label: 'Both get 4 cores; limits only apply under contention', why: 'That is true for shares, not for a quota.' },
              { id: 'c', label: 'B gets half of what A gets because 512 is half of the default 1024', why: 'Shares split contended CPU, and A is not allowed more than its quota anyway.' },
            ]}
          />
          <details className="interview">
            <summary>Interview: “Latency spikes but CPU usage is low. What could a container limit have to do with it?”</summary>
            <p>
              CFS bandwidth control: <code>--cpus</code> sets a quota per 100 ms period. Parallel bursts spend it early in the
              period and every thread waits until the next one, so latency jumps while average use stays low. Confirm with{' '}
              <code>nr_throttled</code>/<code>throttled_time</code> in <code>cpu.stat</code>. Fix by sizing thread pools to the
              quota, raising the quota to cover bursts, or relying on shares instead of a hard quota.
            </p>
            <p><i>Follow-up:</i> “Why does the app think it has all the host's CPUs?” The quota does not change the CPU count or affinity; only cpusets do. Some runtimes (Go 1.25+) read the cgroup limit; Python does not.</p>
          </details>
        </section>

        <p className="draft-note">Draft · technical review pending. Bursts recorded on Docker 29.10.2 (cgroup v1) in a sandbox that is itself limited to 2 CPUs; other lab settings are simulated with the same quota rule.</p>
      </article>

      <div className="bench-instrument">
        <CpuLab cfg={cfg} onChange={setCfg} locked={!answered} lens={lens} onLens={setLens} />
      </div>
    </div>
  )
}
