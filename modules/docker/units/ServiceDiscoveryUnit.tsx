import { useRef, useState } from 'react'
import { Check } from '../../../src/engine/Check'
import type { LensId } from '../../../src/engine/Lens'
import { useUnitProgress } from '../../../src/engine/progress'
import { Recorded } from '../../../src/engine/Recorded'
import { RungRail, type Rung } from '../../../src/engine/RungRail'
import { DnsLab } from '../sims/dns-resolve/DnsLab'
import { resolve, type World } from '../sims/dns-resolve/model'
import { T } from './T'
import './unit.css'

const raw = import.meta.glob('../recorded/dns/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const rec = (n: string) => raw[`../recorded/dns/${n}.txt`]
const ENV = 'Docker 29.10.2 · 2026-12-18'
const LENS_FOR: Record<Rung, LensId> = { 1: 'surface', 2: 'surface', 3: 'production', 4: 'internals' }

export default function ServiceDiscoveryUnit() {
  const [world, setWorldRaw] = useState<World>({ dbNets: ['bridge'], dbRunning: true, clientNet: 'bridge', address: 'name' })
  const [lens, setLens] = useState<LensId>('surface')
  const [rung, setRung] = useState<Rung>(1)
  const [answered, setAnswered] = useState(false)
  const [proved, prove] = useUnitProgress('docker/service-discovery')
  const sections = useRef<Record<Rung, HTMLElement | null>>({ 1: null, 2: null, 3: null, 4: null })

  // L2 task: a client on devcore-other reaches db by name, with db kept on devcore-net.
  const setWorld = (w: World) => {
    setWorldRaw(w)
    if (w.clientNet === 'devcore-other' && w.dbNets.includes('devcore-net') && w.address !== 'ip' && resolve(w).ok) prove(2)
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
        <h1>Finding other containers</h1>
        <div className="situation panel">
          <p>
            Tally's API is configured with <code>DATABASE_HOST=db</code>. Both containers are running, started with plain{' '}
            <code>docker run</code>. The API cannot connect: the name <code>db</code> does not resolve. Someone suggests putting the database's
            IP in the config instead. It works, until the next restart.
          </p>
        </div>

        <section ref={(el) => { sections.current[1] = el }} className="rung" aria-labelledby="s1">
          <h2 id="s1"><span className="rung-tag">L1</span> Basics: names work on your own networks</h2>
          <p>
            Containers started without <code>--network</code> join the <b>default bridge</b>{' '}
            <T id="network">network</T>. There, containers can reach each other only by IP address: there is no name
            resolution.
          </p>
          <Recorded
            title="Default bridge: by name, then by IP"
            env={ENV}
            text={rec('01-default-bridge')}
            predict="Both containers are on the default bridge. Will http://db:8000 work?"
          />
          <p>
            A network you create yourself (a <i>user-defined</i> network) comes with name resolution: every container on it can
            be reached by its container name, and by extra names given with <code>--network-alias</code>.
          </p>
          <Recorded title="A user-defined network: name and alias" env={ENV} text={rec('02-user-network')} />
          <Check
            question="The API and db were both started with plain docker run (no --network). Why does 'db' not resolve?"
            onAnswer={() => setAnswered(true)}
            onPass={() => prove(1)}
            options={[
              { id: 'a', label: 'db has not published port 5432', why: 'Publishing is for reaching a container from outside. Name resolution between containers does not depend on it.' },
              { id: 'b', label: 'They are on the default bridge, which has no name resolution', correct: true, why: 'Create a network (docker network create), and start both containers with --network on it.' },
              { id: 'c', label: 'Container names are only resolvable in Compose', why: 'Any user-defined network resolves container names; Compose just creates one for you.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[2] = el }} className="rung" aria-labelledby="s2">
          <h2 id="s2"><span className="rung-tag">L2</span> Practitioner: networks are walls</h2>
          <p>Containers on different user-defined networks cannot reach each other at all, not even by IP. A container can join several networks.</p>
          <Recorded
            title="Another network, then docker network connect"
            env={ENV}
            text={rec('04-isolation')}
            predict="A client on devcore-other asks for db (on devcore-net) by name, then by IP. What happens each time?"
          />
          <p>
            Note the two different failures. "bad address" is DNS: the name is unknown on that network. "timed out" is the
            network: the address exists, but packets are dropped. Telling them apart tells you where to look.
          </p>
          <p className="task">
            <b>Your task:</b> in the lab, put the client on <code>devcore-other</code>, keep db on <code>devcore-net</code>, and
            make the client reach db by name.{' '}
            {proved.has(2) && <b className="done">Done: db joined both networks.</b>}
          </p>
        </section>

        <section ref={(el) => { sections.current[3] = el }} className="rung" aria-labelledby="s3">
          <h2 id="s3"><span className="rung-tag">L3</span> Production: names, not addresses</h2>
          <ul>
            <li>
              <b>IPs are temporary.</b> Docker assigns an address each time a container starts. In the recording, db came back
              with a different one; the name still worked (Production lens).
            </li>
            <li>
              <b>Startup order.</b> A name exists only while its container runs on the network. An API that starts before the
              database gets a DNS error, not a "connection refused":
            </li>
          </ul>
          <Recorded title="The name does not exist yet" env={ENV} text={rec('05-name-missing')} />
          <ul>
            <li>
              <b>Segment with networks.</b> Put the database on a backend network that only the API joins; the public-facing
              proxy joins a frontend network with the API. Neither needs a published database port.
            </li>
            <li>
              <b>Compose does this for you.</b> <T id="compose" /> creates a <code>&lt;project&gt;_default</code> network and
              each service is reachable by its service name.
            </li>
          </ul>
          <Check
            question="After a deploy, the API logs 'Name or service not known: db' for 20 seconds, then works. What happened?"
            onPass={() => prove(3)}
            options={[
              { id: 'a', label: 'The API started before the db container existed on the network', correct: true, why: 'The name appears when db is running on the network. Retry on startup, or wait for db to be ready (the Compose startup unit).' },
              { id: 'b', label: 'Docker\'s DNS cache was stale for 20 s', why: 'Nothing recorded suggests that; the name simply did not exist yet.' },
              { id: 'c', label: 'The db port was not published', why: 'Unrelated: containers on one network reach each other without publishing, and the error is DNS.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[4] = el }} className="rung" aria-labelledby="s4">
          <h2 id="s4"><span className="rung-tag">L4</span> Senior: the embedded DNS server</h2>
          <p>
            Switch to <b>Under the hood</b>. On a user-defined network, the container's <code>/etc/resolv.conf</code> points to{' '}
            <code>127.0.0.11</code>, Docker's embedded DNS server. It answers for container names and aliases on the networks
            the asking container is attached to, which is why the same name can resolve in one container and fail in another.
          </p>
          <p>
            The default bridge predates this; the old fix was <code>--link</code>, which Docker documents as legacy. Use
            user-defined networks instead.
          </p>
          <Check
            question="Inside a container on devcore-net, nslookup db works. Inside a container on the default bridge, the same command fails. Why?"
            onPass={() => prove(4)}
            options={[
              { id: 'a', label: 'Only user-defined networks use the embedded DNS server, and it answers for containers on the asker\'s networks', correct: true, why: 'The default bridge has no name resolution; on user-defined networks 127.0.0.11 answers for names on those networks.' },
              { id: 'b', label: 'db blocks DNS queries from other networks with a firewall', why: 'There is no per-container DNS firewall; the default-bridge container simply has no resolver that knows db.' },
              { id: 'c', label: 'nslookup only works with Compose', why: 'It worked on a network created with docker network create.' },
            ]}
          />
          <details className="interview">
            <summary>Interview: “Container A can't reach container B by name. How do you debug it?”</summary>
            <p>
              Are both on the same user-defined network (<code>docker inspect</code>, <code>docker network inspect</code>)? Not
              the default bridge? Is B running? Inside A: <code>cat /etc/resolv.conf</code> (127.0.0.11?),{' '}
              <code>nslookup B</code>. A DNS error means name or network membership; a timeout by IP means separate networks;
              "connection refused" means B is reachable but nothing listens on that port.
            </p>
            <p><i>Follow-up:</i> “Why not use the IP?” It is assigned at start and can change; the name follows the container.</p>
          </details>
        </section>

        <p className="draft-note">Draft · technical review pending. Cases marked in the lab were recorded on Docker 29.10.2; the rest follow the documented rules.</p>
      </article>

      <div className="bench-instrument">
        <DnsLab world={world} onChange={setWorld} locked={!answered} lens={lens} onLens={setLens} />
      </div>
    </div>
  )
}
