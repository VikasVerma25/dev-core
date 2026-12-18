import { useRef, useState } from 'react'
import { Check } from '../../../src/engine/Check'
import type { LensId } from '../../../src/engine/Lens'
import { useUnitProgress } from '../../../src/engine/progress'
import { Recorded } from '../../../src/engine/Recorded'
import { RungRail, type Rung } from '../../../src/engine/RungRail'
import { FirewallLab, type FirewallCfg } from '../sims/firewall-path/FirewallLab'
import { check } from '../sims/firewall-path/model'
import { T } from './T'
import './unit.css'

const raw = import.meta.glob('../recorded/firewall/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const rec = (n: string) => raw[`../recorded/firewall/${n}.txt`]
const ENV = 'Docker 29.10.2 · iptables 1.8.13 (nf_tables) · 2026-12-18'
const LENS_FOR: Record<Rung, LensId> = { 1: 'surface', 2: 'surface', 3: 'production', 4: 'internals' }

export default function FirewallUnit() {
  const [cfg, setCfgRaw] = useState<FirewallCfg>({ publish: 'all', rule: 'input', client: 'remote' })
  const [lens, setLens] = useState<LensId>('surface')
  const [rung, setRung] = useState<Rung>(1)
  const [answered, setAnswered] = useState(false)
  const [proved, prove] = useUnitProgress('docker/published-ports-firewall')
  const sections = useRef<Record<Rung, HTMLElement | null>>({ 1: null, 2: null, 3: null, 4: null })

  // L2 task: keep -p 5432:8000 and stop the outside client with a firewall rule.
  const setCfg = (c: FirewallCfg) => {
    setCfgRaw(c)
    if (c.publish === 'all' && c.client === 'remote' && !check(c.publish, c.rule, c.client).ok) prove(2)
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
        <h1>Exposed by accident</h1>
        <div className="situation panel">
          <p>
            Tally's server has a firewall that blocks everything except SSH and HTTPS. Postgres runs in a container with{' '}
            <code>-p 5432:5432</code>, "only for the API". A security scan finds port 5432 open to the internet. The firewall
            rules are still there. How did the packets get past them?
          </p>
        </div>

        <section ref={(el) => { sections.current[1] = el }} className="rung" aria-labelledby="f1">
          <h2 id="f1"><span className="rung-tag">L1</span> Basics: Docker writes its own firewall rules</h2>
          <p>
            To make <T id="port-publishing">published</T> ports work, Docker adds rules to the host's packet filter
            (iptables, by default). The rule for a published port rewrites the destination of incoming packets to the
            container's address. The packet is then forwarded to the container, not delivered to the host, so host firewall
            rules for incoming traffic do not apply to it.
          </p>
          <Recorded
            title="A host firewall rule (INPUT) against the published port"
            env={ENV}
            text={rec('02-input-rule')}
            predict="The host drops all incoming TCP traffic to port 5432 (the kind of rule ufw writes). Can another machine still reach the published port?"
          />
          <p>Docker's own install docs say it plainly: ports you publish bypass firewall rules such as ufw and firewalld.</p>
          <Check
            question="ufw denies 5432 on a server. A container runs with -p 5432:5432. Is Postgres reachable from the internet?"
            onAnswer={() => setAnswered(true)}
            onPass={() => prove(1)}
            options={[
              { id: 'a', label: 'No, ufw denies the port', why: 'Recorded: an INPUT drop rule for 5432 did not stop the request.' },
              { id: 'b', label: 'Yes: Docker redirects the traffic before ufw\'s rules see it', correct: true, why: 'Docker\'s nat rule rewrites the destination, and the packet goes through FORWARD, not INPUT.' },
              { id: 'c', label: 'Only over IPv6', why: 'The recording was over IPv4.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[2] = el }} className="rung" aria-labelledby="f2">
          <h2 id="f2"><span className="rung-tag">L2</span> Practitioner: the right places to block</h2>
          <p>Better than any firewall rule: don't publish what outsiders shouldn't reach.</p>
          <Recorded title="Published on 127.0.0.1 only" env={ENV} text={rec('04-loopback')} />
          <Recorded title="Not published: the API uses a private network" env={ENV} text={rec('05-private-network')} />
          <p>
            When a port must be published but restricted, Docker provides the <code>DOCKER-USER</code> chain: rules there run
            before Docker's own. There is a trap, though:
          </p>
          <Recorded
            title="DOCKER-USER: two attempts"
            env={ENV}
            text={rec('03-docker-user')}
            predict="A DOCKER-USER rule drops --dport 5432. Will the request still get through?"
          />
          <p>
            By the time a packet reaches <code>DOCKER-USER</code>, its destination is already the container's port (8000 here),
            so <code>--dport 5432</code> never matches. The conntrack match <code>--ctorigdstport</code> checks the port the
            client actually asked for.
          </p>
          <p className="task">
            <b>Your task:</b> in the lab, keep <code>-p 5432:8000</code> and block the outside client with a firewall rule.{' '}
            {proved.has(2) && <b className="done">Done: matched the original port in DOCKER-USER.</b>}
          </p>
        </section>

        <section ref={(el) => { sections.current[3] = el }} className="rung" aria-labelledby="f3">
          <h2 id="f3"><span className="rung-tag">L3</span> Production: audit what is published</h2>
          <ul>
            <li><b>List it:</b> <code>docker ps --format '{'{{.Names}} {{.Ports}}'}'</code>. Anything on <code>0.0.0.0</code> or <code>[::]</code> is public unless something else blocks it.</li>
            <li><b>Test from outside:</b> a check run on the server itself says nothing about what the internet sees.</li>
            <li><b>Don't edit Docker's chains</b> (DOCKER, DOCKER-FORWARD): Docker owns them and rewrites them. Use DOCKER-USER.</li>
            <li><b>Don't turn off Docker's firewall handling</b> (<code>"iptables": false</code>) to "fix" this: the docs warn it breaks container networking and can leave ports open to the local network.</li>
          </ul>
          <Check
            question="Which is the best fix for an internal Postgres published with -p 5432:5432?"
            onPass={() => prove(3)}
            options={[
              { id: 'a', label: 'Remove -p and put the API and Postgres on one Docker network', correct: true, why: 'No published port, nothing to filter. The API reaches db:5432 by name.' },
              { id: 'b', label: 'Add ufw deny 5432', why: 'Recorded: a host INPUT rule does not see the traffic.' },
              { id: 'c', label: 'Set "iptables": false in daemon.json', why: 'The docs warn this breaks container networking and can expose ports to the local network.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[4] = el }} className="rung" aria-labelledby="f4">
          <h2 id="f4"><span className="rung-tag">L4</span> Senior: the packet's route through the filter</h2>
          <p>
            Switch to <b>Under the hood</b>. A packet to <code>&lt;host-ip&gt;:5432</code> enters <code>PREROUTING</code> in
            the nat table, where Docker's <code>DOCKER</code> chain rewrites it to <code>&lt;db-ip&gt;:8000</code>. Because
            the new destination is not the host, it is forwarded: the filter table's <code>FORWARD</code> chain jumps to{' '}
            <code>DOCKER-USER</code>, then to Docker's own chains. INPUT, where ufw and most host firewalls put their rules, is
            never reached.
          </p>
          <p>
            Docker 29 also has an <b>experimental</b> nftables backend (<code>--firewall-backend=nftables</code>). It has no
            DOCKER-USER chain; filtering is done differently there. The recordings here use the default iptables backend
            (iptables 1.8.13 with the nf_tables kernel interface, which is not the same thing).
          </p>
          <Check
            question="You need 5432 published but reachable only from 10.0.0.0/8. Where and how?"
            onPass={() => prove(4)}
            options={[
              { id: 'a', label: 'DOCKER-USER: drop if the source is not 10.0.0.0/8 and the original destination port is 5432', correct: true, why: 'DOCKER-USER runs before Docker\'s rules; conntrack matches the port the client used.' },
              { id: 'b', label: 'INPUT: allow 10.0.0.0/8, drop the rest', why: 'INPUT does not see forwarded container traffic.' },
              { id: 'c', label: 'Edit the DNAT rule in the DOCKER chain', why: 'Docker owns that chain and rewrites it; the docs say not to modify its rules.' },
            ]}
          />
          <details className="interview">
            <summary>Interview: “Our firewall blocks a port, but a container on it is reachable from outside. Why?”</summary>
            <p>
              Published ports are DNATed in the nat table and forwarded, so INPUT rules (ufw, firewalld zones on INPUT) never
              see them. Fix: don't publish internal services, bind to 127.0.0.1, or filter in DOCKER-USER, matching the
              original destination with conntrack because DNAT has already happened.
            </p>
            <p><i>Follow-up:</i> “Why did <code>--dport 5432</code> in DOCKER-USER not work?” After DNAT the port is the container port.</p>
          </details>
        </section>

        <p className="draft-note">Draft · technical review pending. Recorded inside a sandbox with its own network namespace; "another machine" is a container on a separate network calling the sandbox's address.</p>
      </article>

      <div className="bench-instrument">
        <FirewallLab cfg={cfg} onChange={setCfg} locked={!answered} lens={lens} onLens={setLens} />
      </div>
    </div>
  )
}
