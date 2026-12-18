import { useRef, useState } from 'react'
import { Check } from '../../../src/engine/Check'
import type { LensId } from '../../../src/engine/Lens'
import { useUnitProgress } from '../../../src/engine/progress'
import { Recorded } from '../../../src/engine/Recorded'
import { RungRail, type Rung } from '../../../src/engine/RungRail'
import { fate } from '../sims/data-survival/model'
import { StorageLab, type StorageCfg } from '../sims/data-survival/StorageLab'
import { T } from './T'
import './unit.css'

const raw = import.meta.glob('../recorded/storage/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const rec = (n: string) => raw[`../recorded/storage/${n}.txt`]
const ENV = 'Docker 29.10.2 · overlayfs · 2026-12-18'
const LENS_FOR: Record<Rung, LensId> = { 1: 'surface', 2: 'surface', 3: 'production', 4: 'internals' }

export default function StorageUnit() {
  const [cfg, setCfgRaw] = useState<StorageCfg>({ store: 'layer', event: 'rm' })
  const [lens, setLens] = useState<LensId>('surface')
  const [rung, setRung] = useState<Rung>(1)
  const [answered, setAnswered] = useState(false)
  const [proved, prove] = useUnitProgress('docker/data-persistence')
  const sections = useRef<Record<Rung, HTMLElement | null>>({ 1: null, 2: null, 3: null, 4: null })

  // L2 task: find a Docker-managed store where the data reaches a new container.
  const setCfg = (c: StorageCfg) => {
    setCfgRaw(c)
    if (c.event === 'new-container' && c.store !== 'bind' && fate(c.store, c.event).kept) prove(2)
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
        <h1>Where did my data go?</h1>
        <div className="situation panel">
          <p>
            A tester spends a morning entering orders into Tally's Postgres container. To pick up a new image, a colleague runs{' '}
            <code>docker rm -f db</code> and starts it again. Every order is gone. Nothing crashed; the data was simply
            stored inside the container that was removed.
          </p>
        </div>

        <section ref={(el) => { sections.current[1] = el }} className="rung" aria-labelledby="d1">
          <h2 id="d1"><span className="rung-tag">L1</span> Basics: a container's own files die with it</h2>
          <p>
            Every container gets a thin writable layer on top of its image's read-only <T id="layer">layers</T>. Whatever the
            app writes lands there. Stopping keeps it; removing the container deletes it.
          </p>
          <Recorded
            title="The writable layer"
            env={ENV}
            text={rec('01-writable-layer')}
            predict="A container writes /data.txt, is stopped and started, then removed. A new container from the same image reads /data.txt. What does each step show?"
          />
          <p>
            A <T id="volume">volume</T> is storage that Docker manages outside any container. It outlives them:
          </p>
          <Recorded title="A named volume" env={ENV} text={rec('02-named-volume')} />
          <Check
            question="Which of these deletes the data a container wrote to its own filesystem (no volume)?"
            onAnswer={() => setAnswered(true)}
            onPass={() => prove(1)}
            options={[
              { id: 'a', label: 'docker stop, then docker start', why: 'Recorded: the file was still there after a restart.' },
              { id: 'b', label: 'docker rm (or a deploy that recreates the container)', correct: true, why: 'The writable layer belongs to the container and is deleted with it.' },
              { id: 'c', label: 'Rebuilding the image', why: 'A rebuild does not touch existing containers; recreating them from the new image does.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[2] = el }} className="rung" aria-labelledby="d2">
          <h2 id="d2"><span className="rung-tag">L2</span> Practitioner: four places to put data</h2>
          <ul>
            <li><b>Named volume</b> (<code>-v name:/path</code>): Docker manages the location; survives containers; the default choice for databases.</li>
            <li><b>Anonymous volume</b>: created when an image declares <code>VOLUME</code> and you don't mount anything there. It has a random name, so a new container never finds it again.</li>
            <li><b><T id="bind-mount">Bind mount</T></b> (<code>-v /host/path:/path</code>): a host folder; good for source code in development and config files.</li>
            <li><b>tmpfs</b> (<code>--tmpfs /path</code>): memory only, gone when the container stops.</li>
          </ul>
          <Recorded
            title="An image with VOLUME, removed with and without -v"
            env={ENV}
            text={rec('03-anonymous')}
            predict="The image declares VOLUME /seed. After docker run and docker rm (no -v), is the volume still there?"
          />
          <Recorded title="tmpfs over a restart" env={ENV} text={rec('05-tmpfs')} />
          <p className="task">
            <b>Your task:</b> in the lab, find where Tally should write orders so that a <i>new container</i> from the same
            image still sees them, using storage Docker manages (not a host folder).{' '}
            {proved.has(2) && <b className="done">Done: a named volume.</b>}
          </p>
        </section>

        <section ref={(el) => { sections.current[3] = el }} className="rung" aria-labelledby="d3">
          <h2 id="d3"><span className="rung-tag">L3</span> Production: name it, back it up, clean up</h2>
          <ul>
            <li><b>Always name database volumes.</b> If an image declares <code>VOLUME</code> (check with <code>docker image inspect -f '{'{{.Config.Volumes}}'}' &lt;image&gt;</code>) and you mount nothing there, each new container quietly gets a new, empty anonymous volume.</li>
            <li><b>Back up volumes</b>: Docker's docs show mounting the volume into a throwaway container and running <code>tar</code> (Production lens). For databases, prefer the database's own dump tool so the copy is consistent.</li>
            <li><b>Clean up deliberately</b>: <code>docker rm -v</code> and <code>--rm</code> remove anonymous volumes, never named ones. <code>docker volume prune</code> removes unused volumes: read what it lists first.</li>
          </ul>
          <Check
            question="A Compose file runs a database image that declares VOLUME for its data directory, with no volume entry. After docker compose down and up, the data is gone. Why?"
            onPass={() => prove(3)}
            options={[
              { id: 'a', label: 'The new container got a new anonymous volume; the old one is orphaned (or removed)', correct: true, why: 'Anonymous volumes have random names, so nothing reconnects them. Mount a named volume at the data directory.' },
              { id: 'b', label: 'VOLUME stores data in memory', why: 'That is tmpfs. VOLUME creates a mount point that gets a disk-backed volume.' },
              { id: 'c', label: 'The database deletes its data on shutdown', why: 'The data was written; the new container just never saw that volume.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[4] = el }} className="rung" aria-labelledby="d4">
          <h2 id="d4"><span className="rung-tag">L4</span> Senior: copy-on-first-mount and its surprises</h2>
          <p>
            Switch to <b>Under the hood</b>. When an <i>empty</i> volume is mounted over a directory that has files in the
            image, Docker copies those files into the volume. That is why a fresh database volume starts with the image's
            defaults. It happens only once: later images with new defaults do not update a volume that already has data.
            A bind mount never copies; it hides whatever the image had at that path.
          </p>
          <p>
            Volumes live under Docker's data root (here <code>/var/lib/docker/volumes/&lt;name&gt;/_data</code>). Docker's
            storage driver docs recommend volumes for write-heavy data: writes there avoid the copy-on-write layers, where
            the first change to a file copies the whole file up.
          </p>
          <Check
            question="Version 2 of an image adds /app/config/new.yml. Containers mount a named volume at /app/config that was first used with version 1. Is new.yml there?"
            onPass={() => prove(4)}
            options={[
              { id: 'a', label: 'No: the image is copied in only when the volume is empty', correct: true, why: 'The volume already holds v1 files, so nothing is copied. Ship defaults elsewhere, or migrate them explicitly.' },
              { id: 'b', label: 'Yes: Docker merges new files into volumes', why: 'There is no merge. The copy happens once, into an empty volume.' },
              { id: 'c', label: 'Only if you use --mount instead of -v', why: 'Both syntaxes behave the same here.' },
            ]}
          />
          <details className="interview">
            <summary>Interview: “Volumes vs bind mounts: when do you use which?”</summary>
            <p>
              Named volumes for data Docker should own (databases, uploads): portable, created on demand, filled from the image
              on first use, backed up via a helper container. Bind mounts when the host must see or provide the files: source
              code in development, config files, sockets. tmpfs for scratch and secrets that must not hit disk (it can still be
              swapped).
            </p>
            <p><i>Follow-up:</i> “Why did a bind mount make my app's files disappear?” It hides the image's directory at that path.</p>
          </details>
        </section>

        <p className="draft-note">Draft · technical review pending. Each kind of storage was recorded on Docker 29.10.2; the lab table combines them using the documented rules.</p>
      </article>

      <div className="bench-instrument">
        <StorageLab cfg={cfg} onChange={setCfg} locked={!answered} lens={lens} onLens={setLens} />
      </div>
    </div>
  )
}
