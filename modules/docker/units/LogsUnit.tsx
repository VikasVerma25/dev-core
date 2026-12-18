import { useRef, useState } from 'react'
import { Check } from '../../../src/engine/Check'
import type { LensId } from '../../../src/engine/Lens'
import { useUnitProgress } from '../../../src/engine/progress'
import { Recorded } from '../../../src/engine/Recorded'
import { RungRail, type Rung } from '../../../src/engine/RungRail'
import { LogDiskLab } from '../sims/log-growth/LogDiskLab'
import type { Setup } from '../sims/log-growth/model'
import { T } from './T'
import './unit.css'

const raw = import.meta.glob('../recorded/logs/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const rec = (n: string) => raw[`../recorded/logs/${n}.txt`]
const ENV = 'Docker 29.10.2 · 2026-12-18'
const LENS_FOR: Record<Rung, LensId> = { 1: 'surface', 2: 'surface', 3: 'production', 4: 'internals' }

const DAEMON_JSON = `{
  "log-driver": "local"
}`

export default function LogsUnit() {
  const [cfg, setCfgRaw] = useState<{ setup: Setup; rate: number; free: number }>({ setup: 'json-default', rate: 200, free: 20 })
  const [lens, setLens] = useState<LensId>('surface')
  const [rung, setRung] = useState<Rung>(1)
  const [answered, setAnswered] = useState(false)
  const [proved, prove] = useUnitProgress('docker/logs')
  const sections = useRef<Record<Rung, HTMLElement | null>>({ 1: null, 2: null, 3: null, 4: null })

  // L2 task: at Tally's traffic, a setup that can never fill the disk.
  const setCfg = (c: typeof cfg) => {
    setCfgRaw(c)
    if (c.setup !== 'json-default' && c.rate >= 200) prove(2)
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
        <h1>Disk full</h1>
        <div className="situation panel">
          <p>
            The Tally server's disk is 100% full and the database has stopped accepting writes. Nobody has deployed in weeks.
            The images are small, there are no big volumes, and <code>docker system df</code> shows nothing alarming. Yet the
            disk keeps filling, a little every hour.
          </p>
        </div>

        <section ref={(el) => { sections.current[1] = el }} className="rung" aria-labelledby="g1">
          <h2 id="g1"><span className="rung-tag">L1</span> Basics: where container output goes</h2>
          <p>
            Whatever a container writes to standard output and standard error, Docker captures and stores through a{' '}
            <T id="logging-driver">logging driver</T>. Unless configured otherwise, that is <code>json-file</code>: one file
            per container on the host's disk, which <code>docker logs</code> reads.
          </p>
          <Recorded title="The default driver" env={ENV} text={rec('01-defaults')} />
          <Recorded
            title="Tally's API after 50,000 requests"
            env={ENV}
            text={rec('02-json-file')}
            predict="The API printed 50,000 access-log lines of about 75 characters (about 3.8 MB of text). How big will its log file be?"
          />
          <p>
            About 7 MB: each line is wrapped in JSON with the stream name and a timestamp, nearly doubling it. And the default
            has no limit: <i>"By default, no log-rotation is performed."</i> A busy API writes this every few minutes, for as
            long as the container exists.
          </p>
          <Recorded title="Reading logs without dumping everything" env={ENV} text={rec('06-reading')} />
          <Check
            question="Tally's API has run for 40 days with default settings. How much of its output is still on the server's disk?"
            onAnswer={() => setAnswered(true)}
            onPass={() => prove(1)}
            options={[
              { id: 'a', label: 'The last few megabytes: Docker rotates logs', why: 'json-file does not rotate unless you set max-size.' },
              { id: 'b', label: 'All 40 days of it, in one JSON file per container', correct: true, why: 'No rotation by default. The file only goes away when the container is removed.' },
              { id: 'c', label: 'None: logs are kept in memory', why: 'They are written to /var/lib/docker/containers/<id>/<id>-json.log, recorded above.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[2] = el }} className="rung" aria-labelledby="g2">
          <h2 id="g2"><span className="rung-tag">L2</span> Practitioner: rotation and the local driver</h2>
          <p>Two ways to cap it, recorded with the same 50,000 lines:</p>
          <ul>
            <li><code>--log-opt max-size=1m --log-opt max-file=3</code>: json-file rotates; at most three files of 1,000,000 bytes.</li>
            <li><code>--log-driver local</code>: Docker's recommended driver. It rotates by default (5 files of 20 MB, compressed) and uses a more compact format.</li>
          </ul>
          <Recorded
            title="Rotation, and the local driver"
            env={ENV}
            text={rec('03-rotation')}
            predict="With max-size=1m and max-file=3, how many of the 50,000 lines will docker logs still show?"
          />
          <p>
            Rotation trades history for disk: l2 kept only the last 14,980 lines. The <code>local</code> driver still had
            all 50,000, in less space than json-file used.
          </p>
          <p className="task">
            <b>Your task:</b> Tally logs about 200 lines a second, and the server has 20 GB free. In the lab, find a setup that
            can never fill the disk, and check how much history <code>docker logs</code> still has.{' '}
            {proved.has(2) && <b className="done">Done: capped. Note the history it costs.</b>}
          </p>
          <p>
            To change the default for the whole host, set it in <code>/etc/docker/daemon.json</code> and restart dockerd:
          </p>
          <pre className="code">{DAEMON_JSON}</pre>
          <p>
            The catch: <i>"Existing containers don't use the new logging configuration automatically."</i> Containers keep the
            settings they were created with, so they must be re-created to pick it up.
          </p>
        </section>

        <section ref={(el) => { sections.current[3] = el }} className="rung" aria-labelledby="g3">
          <h2 id="g3"><span className="rung-tag">L3</span> Production: finding it, and the logs Docker never sees</h2>
          <p>
            Switch to the <b>Production</b> lens. <code>docker system df</code> does not count log files, which is why it
            looked harmless. The container directories under <code>/var/lib/docker/containers/</code> show them.
          </p>
          <p>The opposite mistake: an app that writes its log to a file inside the container.</p>
          <Recorded
            title="An app that logs to /tmp/tally.log"
            env={ENV}
            text={rec('04-file-inside')}
            predict="The app wrote 50,000 lines to a file inside the container. What will docker logs show?"
          />
          <p>
            Nothing reaches <code>docker logs</code> or any log shipper, the file grows in the container's writable layer with
            no rotation at all, and it disappears with the container. Log to stdout and stderr.
          </p>
          <p>And removing a container removes its log, including the evidence of why it failed:</p>
          <Recorded title="docker rm takes the log with it" env={ENV} text={rec('07-rm')} />
          <p>
            For anything you need to keep, send logs off the host: a driver like <code>fluentd</code>, <code>awslogs</code>{' '}
            or <code>gcplogs</code>, or an agent that reads the files. With a remote driver, Docker keeps a local cache (5 files
            of 20 MB by default) so <code>docker logs</code> still works.
          </p>
          <Check
            question="You switch the daemon default to the local driver and restart dockerd. A week later the disk is full again. What did you miss?"
            onPass={() => prove(3)}
            options={[
              { id: 'a', label: 'The local driver does not rotate', why: 'It does, by default: 5 files of 20 MB.' },
              { id: 'b', label: 'The running containers kept json-file: they were never re-created', correct: true, why: 'Daemon defaults apply only to containers created afterwards. Re-create them (docker compose up -d --force-recreate, or a redeploy).' },
              { id: 'c', label: 'docker system df needs to be run to apply it', why: 'system df only reports; it changes nothing.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[4] = el }} className="rung" aria-labelledby="g4">
          <h2 id="g4"><span className="rung-tag">L4</span> Senior: sizing, delivery modes and back pressure</h2>
          <p>
            Switch to <b>Under the hood</b>. A cap is a decision about history: <code>max-size × max-file</code> divided by
            your log rate is how far back <code>docker logs</code> can see during an incident. Size it from bytes per line on
            disk (here 143 for json-file, 100 for local), not from the text length.
          </p>
          <p>
            Delivery is the other trade-off. By default it is <i>blocking</i>: the app's write to stdout waits until the driver
            accepts the line. With a slow remote driver that is back pressure into your app: <i>"Applications are likely to
            fail in unexpected ways when STDERR or STDOUT streams block."</i> <code>--log-opt mode=non-blocking</code> puts
            lines in a buffer (<code>max-buffer-size</code>, default 1 MB) and drops new ones when it is full: you lose log
            lines instead of requests.
          </p>
          <Check
            question="Tally ships logs with a remote driver. During a log-backend outage, API latency climbs and requests time out. Most likely cause and fix?"
            onPass={() => prove(4)}
            options={[
              { id: 'a', label: 'Blocking delivery: writes to stdout wait for the driver. Use non-blocking mode with a buffer', correct: true, why: 'The default mode blocks the app on logging back pressure. Non-blocking drops lines when the buffer is full instead.' },
              { id: 'b', label: 'The local cache filled the disk', why: 'The dual-logging cache is capped (5 × 20 MB by default).' },
              { id: 'c', label: 'docker logs is slow', why: 'Reading logs does not affect the app.' },
            ]}
          />
          <details className="interview">
            <summary>Interview: “A host's disk fills up with no deploys. How do you find and fix it?”</summary>
            <p>
              <code>df</code>/<code>du</code> to find the directory; <code>docker system df -v</code> for images, writable
              layers, volumes and build cache; container log files under <code>/var/lib/docker/containers</code>, which system
              df doesn't count. Fix: rotation (<code>max-size</code>/<code>max-file</code>) or the <code>local</code> driver,
              set as the daemon default and applied by re-creating containers; ship logs off the host.
            </p>
            <p><i>Follow-up:</i> “Why not just truncate the file?” It is a quick relief, but you lose evidence and it comes back. Fix the configuration.</p>
          </details>
          <details className="interview">
            <summary>Interview: “Blocking vs non-blocking log delivery?”</summary>
            <p>Blocking (default) never drops lines but can stall the app when the driver is slow. Non-blocking keeps the app fast and drops lines when its buffer is full. Choose by what is worse for this service: lost lines or stalled requests.</p>
          </details>
        </section>

        <p className="draft-note">Draft · technical review pending. Outputs recorded on Docker 29.10.2; the lab's arithmetic uses the recorded bytes per line and the documented caps.</p>
      </article>

      <div className="bench-instrument">
        <LogDiskLab {...cfg} onChange={setCfg} locked={!answered} lens={lens} onLens={setLens} />
      </div>
    </div>
  )
}
