import { useRef, useState } from 'react'
import { Check } from '../../../src/engine/Check'
import type { LensId } from '../../../src/engine/Lens'
import { useUnitProgress } from '../../../src/engine/progress'
import { Recorded } from '../../../src/engine/Recorded'
import { RungRail, type Rung } from '../../../src/engine/RungRail'
import { write, type Mount } from '../sims/mount-perms/model'
import { PermsLab } from '../sims/mount-perms/PermsLab'
import { T } from './T'
import './unit.css'

const raw = import.meta.glob('../recorded/permissions/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const rec = (n: string) => raw[`../recorded/permissions/${n}.txt`]
const ENV = 'Docker 29.10.2 · 2026-12-18 · "the host" is the sandbox\'s Docker host'
const LENS_FOR: Record<Rung, LensId> = { 1: 'surface', 2: 'surface', 3: 'production', 4: 'internals' }

export default function PermissionsUnit() {
  const [m, setMRaw] = useState<Mount>({ kind: 'bind', ownerUid: 0, mode: '755', user: 1000, readOnly: false })
  const [lens, setLens] = useState<LensId>('surface')
  const [rung, setRung] = useState<Rung>(1)
  const [answered, setAnswered] = useState(false)
  const [proved, prove] = useUnitProgress('docker/permissions')
  const sections = useRef<Record<Rung, HTMLElement | null>>({ 1: null, 2: null, 3: null, 4: null })

  // L2 task: the worker (uid 1000) writes to the bind mount without root and without 777.
  const setM = (x: Mount) => {
    setMRaw(x)
    if (x.kind === 'bind' && x.user !== 0 && x.mode !== '777' && write(x).ok) prove(2)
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
        <p className="eyebrow">Docker · Storage</p>
        <h1>Permission denied</h1>
        <div className="situation panel">
          <p>
            Tally's report worker was hardened to run as a normal user instead of root. It writes CSV exports to{' '}
            <code>/data</code>, a <T id="bind-mount">bind mount</T> of <code>/srv/reports</code> on the server. After the
            change, every export fails with "Permission denied", although <code>ls</code> inside the container shows the
            folder is there.
          </p>
        </div>

        <section ref={(el) => { sections.current[1] = el }} className="rung" aria-labelledby="p1">
          <h2 id="p1"><span className="rung-tag">L1</span> Basics: the host's file permissions still apply</h2>
          <p>
            A bind mount is the host's folder, with the host's owner and permissions. Linux checks them against the user ID
            (uid) the process runs as. The <code>USER</code> instruction in a Dockerfile sets that uid.
          </p>
          <Recorded
            title="A non-root worker and a root-owned host folder"
            env={ENV}
            text={rec('01-denied')}
            predict="The folder on the host belongs to root with mode 755. The worker runs as uid 1000. Can it create a file?"
          />
          <Check
            question="The worker runs as uid 1000. The bind-mounted host folder is owned by root, mode 755. Why does writing fail?"
            onAnswer={() => setAnswered(true)}
            onPass={() => prove(1)}
            options={[
              { id: 'a', label: 'Bind mounts are read-only by default', why: 'They are read-write unless you add :ro. Root could write here.' },
              { id: 'b', label: 'Only the owner (root) may write to a 755 folder, and uid 1000 is not the owner', correct: true, why: '755 = owner read/write/execute, everyone else read/execute. The container user is "everyone else".' },
              { id: 'c', label: 'Docker blocks non-root users from mounts', why: 'Docker does not; the kernel\'s normal permission check does.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[2] = el }} className="rung" aria-labelledby="p2">
          <h2 id="p2"><span className="rung-tag">L2</span> Practitioner: numbers, not names</h2>
          <p>
            The container and the host have separate user lists (<code>/etc/passwd</code>), but share the same kernel and the
            same numbers. "worker" exists only inside; on the host, the file just belongs to 1000.
          </p>
          <Recorded title="Two ways to make it work" env={ENV} text={rec('03-fixes')} />
          <p>
            Either give the folder to the container's uid (<code>chown 1000:1000</code>), or run the container as the folder's
            owner (<code>--user</code>). On a developer laptop the second is common: <code>--user $(id -u):$(id -g)</code>
            makes files you create in a mounted source folder yours.
          </p>
          <p className="task">
            <b>Your task:</b> in the lab, let the worker write to the bind mount without running as root and without mode 777.{' '}
            {proved.has(2) && <b className="done">Done: owner and uid match.</b>}
          </p>
        </section>

        <section ref={(el) => { sections.current[3] = el }} className="rung" aria-labelledby="p3">
          <h2 id="p3"><span className="rung-tag">L3</span> Production: the shortcuts that backfire</h2>
          <ul>
            <li><b>Running as root to fix it</b> undoes the hardening, and leaves root-owned files on the host that normal users then cannot delete (Production lens).</li>
            <li><b><code>chmod 777</code></b> lets every user and container on the host write there.</li>
            <li><b>A named volume</b> avoids the mismatch: an empty volume copies the image's directory, owner included.</li>
          </ul>
          <Recorded title="A new named volume, owned as in the image" env={ENV} text={rec('05-volume-ownership')} />
          <p>And when a container should only read (config, certificates), say so:</p>
          <Recorded title="Read-only mount, even for root" env={ENV} text={rec('06-read-only')} />
          <Check
            question="A team 'fixes' the denied writes by adding --user root. What is the best response?"
            onPass={() => prove(3)}
            options={[
              { id: 'a', label: 'Keep the non-root user; chown the host folder to its uid (or use a named volume)', correct: true, why: 'It fixes the cause and keeps the container unprivileged.' },
              { id: 'b', label: 'Fine, as long as the folder is chmod 777 too', why: 'That widens access twice.' },
              { id: 'c', label: 'Fine: root in a container is harmless', why: 'Without user-namespace remapping, uid 0 inside writes files as uid 0 on the host (recorded).' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[4] = el }} className="rung" aria-labelledby="p4">
          <h2 id="p4"><span className="rung-tag">L4</span> Senior: who owns the numbers</h2>
          <p>
            Switch to <b>Under the hood</b>. Without remapping, a container's uids are the host's uids. Docker can remap them
            with user namespaces (<code>userns-remap</code>): root in the container becomes an unprivileged high uid on the
            host. That protects the host, but changes ownership of every bind-mounted file, so plan the numbers before turning
            it on. Rootless Docker does something similar for the whole daemon.
          </p>
          <p>
            In images, choose a fixed numeric uid (<code>USER 10001</code>, not just a name) so the number is stable across
            image rebuilds and known to whoever provisions host folders.
          </p>
          <Check
            question="With userns-remap enabled, a container runs as root and writes to a bind mount. Who owns the new file on the host?"
            onPass={() => prove(4)}
            options={[
              { id: 'a', label: 'A high, unprivileged uid from the remap range, not 0', correct: true, why: 'User namespaces map container uid 0 to a subordinate host uid.' },
              { id: 'b', label: 'uid 0, as without remapping', why: 'That is the default (recorded), and exactly what remapping changes.' },
              { id: 'c', label: 'The host user who ran docker run', why: 'The docker CLI user does not decide file ownership; the process uid (after mapping) does.' },
            ]}
          />
          <details className="interview">
            <summary>Interview: “A container gets Permission denied on a mounted folder. Walk me through it.”</summary>
            <p>
              <code>docker exec … id</code> for the uid; <code>ls -ln</code> on the host folder for numeric owner and mode;
              compare. Check for <code>:ro</code>. Fix by aligning the numbers (chown to the image's uid, or <code>--user</code>
              to the folder's), or by using a named volume. Avoid root and 777. Mention SELinux labels (<code>:z</code>) on
              SELinux hosts and userns-remap as other causes.
            </p>
            <p><i>Follow-up:</i> “Why does ls inside show the folder but writing fails?” Read and execute are allowed to others; write is not.</p>
          </details>
        </section>

        <p className="draft-note">Draft · technical review pending. Recorded on Docker 29.10.2 without user-namespace remapping; userns-remap, rootless Docker and SELinux labels are described from the docs, not recorded.</p>
      </article>

      <div className="bench-instrument">
        <PermsLab m={m} onChange={setM} locked={!answered} lens={lens} onLens={setLens} />
      </div>
    </div>
  )
}
