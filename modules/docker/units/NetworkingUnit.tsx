import { useRef, useState } from 'react'
import { Check } from '../../../src/engine/Check'
import type { LensId } from '../../../src/engine/Lens'
import { useUnitProgress } from '../../../src/engine/progress'
import { Recorded } from '../../../src/engine/Recorded'
import { RungRail, type Rung } from '../../../src/engine/RungRail'
import { reach } from '../sims/packet-path/model'
import { PacketLab, type PacketCfg } from '../sims/packet-path/PacketLab'
import { T } from './T'
import './unit.css'

const raw = import.meta.glob('../recorded/ports/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const rec = (n: string) => raw[`../recorded/ports/${n}.txt`]
const ENV = 'Docker 29.10.2 · 2026-12-18 · "the host" is the sandbox\'s Docker host'
const LENS_FOR: Record<Rung, LensId> = { 1: 'surface', 2: 'surface', 3: 'production', 4: 'internals' }

export default function NetworkingUnit() {
  const [cfg, setCfgRaw] = useState<PacketCfg>({ publish: 'none', bind: 'any', client: 'host-localhost' })
  const [lens, setLens] = useState<LensId>('surface')
  const [rung, setRung] = useState<Rung>(1)
  const [answered, setAnswered] = useState(false)
  const [proved, prove] = useUnitProgress('docker/networking-basics')
  const sections = useRef<Record<Rung, HTMLElement | null>>({ 1: null, 2: null, 3: null, 4: null })

  // L2 task: another container reaches Tally through the host.
  const setCfg = (c: PacketCfg) => {
    setCfgRaw(c)
    if (c.client === 'container-host-gateway' && reach(c.publish, c.bind, c.client).ok) prove(2)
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
        <p className="eyebrow">Docker · Networking</p>
        <h1>Can't reach my app</h1>
        <div className="situation panel">
          <p>
            A teammate starts Tally with <code>docker run -d tally</code>. <code>docker ps</code> says it is up, the logs say
            "Running on port 8000", and yet <code>curl localhost:8000</code> on the same machine fails. A second attempt, with{' '}
            <code>-p</code>, fails differently: "connection reset by peer". Two different mistakes, one symptom.
          </p>
        </div>

        <section ref={(el) => { sections.current[1] = el }} className="rung" aria-labelledby="e1">
          <h2 id="e1"><span className="rung-tag">L1</span> Basics: running is not reachable</h2>
          <p>
            Each container has its own <T id="network">network</T> namespace: its own interfaces, its own{' '}
            <code>localhost</code>, its own ports. Port 8000 inside the container is not port 8000 on the host until you{' '}
            <T id="port-publishing">publish</T> it.
          </p>
          <Recorded
            title="Running, not published"
            env={ENV}
            text={rec('01-not-published')}
            predict="Tally runs without -p. What happens when the host requests localhost:8000, and what happens when it uses the container's own bridge IP?"
          />
          <p>
            <code>localhost:8000</code> is refused: nothing on the host listens there. The container's own address works, but
            only from the Docker host itself; other machines cannot route to it. Publishing fixes it:
          </p>
          <Recorded title="Published with -p 8000:8000" env={ENV} text={rec('02-published')} />
          <p>
            <code>EXPOSE 8000</code> in a Dockerfile does not do this. It is documentation, used by <code>-P</code>, which
            publishes every exposed port on a random host port:
          </p>
          <Recorded title="EXPOSE alone, then -P" env={ENV} text={rec('04-expose')} />
          <Check
            question="Tally's Dockerfile has EXPOSE 8000. You run docker run -d tally. Can a browser on another machine reach it on port 8000?"
            onAnswer={() => setAnswered(true)}
            onPass={() => prove(1)}
            options={[
              { id: 'a', label: 'Yes, EXPOSE publishes the port', why: 'Recorded: with only --expose (the same as EXPOSE), docker port shows nothing.' },
              { id: 'b', label: 'No, nothing is published without -p (or -P)', correct: true, why: 'EXPOSE is metadata. -p 8000:8000 publishes; -P publishes exposed ports on random host ports.' },
              { id: 'c', label: 'Only via the container\'s IP address', why: 'Only the Docker host can reach the container\'s bridge IP. Other machines cannot.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[2] = el }} className="rung" aria-labelledby="e2">
          <h2 id="e2"><span className="rung-tag">L2</span> Practitioner: localhost means "this container"</h2>
          <p>The second mistake: the app itself listens only on its own loopback.</p>
          <Recorded
            title="Published, but the app listens on 127.0.0.1"
            env={ENV}
            text={rec('03-listens-on-loopback')}
            predict="Flask's app.run() listens on 127.0.0.1 by default. With -p 8001:8000, what does the host get on localhost:8001?"
          />
          <p>
            The published port forwards traffic to the container's network interface, not to its loopback, so the connection
            arrives and is reset. Inside, the app answers fine, which makes this one confusing. The fix is in the app: listen on{' '}
            <code>0.0.0.0</code> (Tally's <code>app.py</code> does).
          </p>
          <p>The same rule bites the other way: inside a container, <code>localhost</code> is the container, not the host.</p>
          <Recorded title="Calling a service on the host from another container" env={ENV} text={rec('06-localhost-inside')} />
          <p>
            <code>--add-host host.docker.internal:host-gateway</code> gives the container a name for the host. Between
            containers, a shared network with names is better; that is the next unit.
          </p>
          <p className="task">
            <b>Your task:</b> in the lab, make a request from another container reach Tally through the host.{' '}
            {proved.has(2) && <b className="done">Done: published, listening on all addresses, and called via host-gateway.</b>}
          </p>
        </section>

        <section ref={(el) => { sections.current[3] = el }} className="rung" aria-labelledby="e3">
          <h2 id="e3"><span className="rung-tag">L3</span> Production: published means public</h2>
          <p>
            Switch to the <b>Production</b> lens. <code>-p 8000:8000</code> without an address publishes on <i>all</i> host
            addresses, IPv4 and IPv6. Docker's own docs call publishing "insecure by default": the port is open to anyone who
            can reach the server. Publish internal services on loopback only:
          </p>
          <Recorded title="Published on 127.0.0.1 only" env={ENV} text={rec('05-loopback-only')} />
          <p>
            And published ports can get past the host's firewall; the <a href="#/docker/published-ports-firewall">firewall
            unit</a> covers that. A port can also be published only once per host address, protocol and port (the{' '}
            <a href="#/docker/orientation">orientation unit</a> recorded the conflict).
          </p>
          <Check
            question="Tally's Postgres runs on the production server with -p 5432:5432 so the API container can reach it. What is the risk, and the better setup?"
            onPass={() => prove(3)}
            options={[
              { id: 'a', label: 'No risk: only containers use port 5432', why: 'Published on 0.0.0.0 and [::], it is reachable by any machine that can reach the server.' },
              { id: 'b', label: 'Postgres is exposed to the network; don\'t publish it, put API and DB on one Docker network (or publish on 127.0.0.1 if the host needs it)', correct: true, why: 'Containers on a shared network reach each other without publishing. Publish only what outsiders must reach.' },
              { id: 'c', label: 'The risk is a port conflict', why: 'A conflict is an annoyance. An exposed database is an incident.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[4] = el }} className="rung" aria-labelledby="e4">
          <h2 id="e4"><span className="rung-tag">L4</span> Senior: the path of a packet</h2>
          <p>
            Switch to <b>Under the hood</b>. A request to a published port reaches the host, is handed to the container's
            bridge address (by the <code>docker-proxy</code> process holding the host port, or by NAT rules), crosses the
            bridge to the container's <code>eth0</code>, and must find a socket listening there. Each hop is a place to
            check: <code>docker port</code> (published?), the host's listening sockets, the container's IP, and what the app
            listens on.
          </p>
          <p>
            On Linux, the Docker host can reach every port of a container on a bridge network directly, published or not;
            other machines can only reach published ports. <code>-P</code> picks ports from the kernel's ephemeral range.
          </p>
          <Check
            question="curl localhost:8080 from the host gives 'connection reset by peer'. docker port shows 8080/tcp -> 0.0.0.0:8080. What do you check next?"
            onPass={() => prove(4)}
            options={[
              { id: 'a', label: 'Whether the app inside listens on 0.0.0.0 or only on 127.0.0.1', correct: true, why: 'Published and forwarded, then reset at the container: the classic sign of an app bound to loopback.' },
              { id: 'b', label: 'The host firewall', why: 'A firewall drop usually times out; here the connection reached the container and was reset.' },
              { id: 'c', label: 'Whether the image has EXPOSE 8080', why: 'EXPOSE changes nothing once -p is given; docker port already shows the mapping.' },
            ]}
          />
          <details className="interview">
            <summary>Interview: “The container is running but you can't reach the app. Walk me through it.”</summary>
            <p>
              Is it published (<code>docker port</code>, <code>docker ps</code> PORTS)? On which host address (0.0.0.0 vs
              127.0.0.1)? Is the request going to the right host port? Does the app answer inside the container (<code>docker
              exec</code>)? What address does it listen on (logs, <code>ss -ltn</code> inside)? Refused at the host: not
              published. Reset: published, but the app listens on loopback. Timeout: a firewall or routing in between.
            </p>
            <p><i>Follow-up:</i> “Does EXPOSE matter?” Only as documentation and for -P.</p>
          </details>
          <details className="interview">
            <summary>Interview: “How does a container call a service on the host?”</summary>
            <p>Not via localhost, which is the container itself. Use the host's address, <code>--add-host host.docker.internal:host-gateway</code>, or put the service in a container on the same network.</p>
          </details>
        </section>

        <p className="draft-note">Draft · technical review pending. Requests marked in the lab were recorded on Docker 29.10.2; the rest follow the documented rules.</p>
      </article>

      <div className="bench-instrument">
        <PacketLab cfg={cfg} onChange={setCfg} locked={!answered} lens={lens} onLens={setLens} />
      </div>
    </div>
  )
}
