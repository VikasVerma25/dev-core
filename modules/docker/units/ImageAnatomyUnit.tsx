import { useRef, useState } from 'react'
import { Check } from '../../../src/engine/Check'
import type { LensId } from '../../../src/engine/Lens'
import { useUnitProgress } from '../../../src/engine/progress'
import { Recorded } from '../../../src/engine/Recorded'
import { RungRail, type Rung } from '../../../src/engine/RungRail'
import { play, type RefStyle } from '../sims/tag-drift/model'
import { TagLab } from '../sims/tag-drift/TagLab'
import { T } from './T'
import './unit.css'

const raw = import.meta.glob('../recorded/image-anatomy/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const rec = (n: string) => raw[`../recorded/image-anatomy/${n}.txt`]
const ENV = 'Docker 29.10.2 · local registry:2 · 2026-12-18'
const LENS_FOR: Record<Rung, LensId> = { 1: 'surface', 2: 'surface', 3: 'production', 4: 'internals' }

export default function ImageAnatomyUnit() {
  const [style, setStyleRaw] = useState<RefStyle>('latest')
  const [lens, setLens] = useState<LensId>('surface')
  const [rung, setRung] = useState<Rung>(1)
  const [answered, setAnswered] = useState(false)
  const [proved, prove] = useUnitProgress('docker/image-anatomy')
  const sections = useRef<Record<Rung, HTMLElement | null>>({ 1: null, 2: null, 3: null, 4: null })

  // L2 task: production runs exactly what staging tested, guaranteed (digest).
  const setStyle = (s: RefStyle) => {
    setStyleRaw(s)
    if (s === 'digest' && play(s).every((d) => d.runs === 'v1')) prove(2)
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
        <p className="eyebrow">Docker · Images</p>
        <h1>What is inside an image</h1>
        <div className="situation panel">
          <p>
            Staging tested Tally on Monday and it passed. On Friday, production deploys the same <code>tally:latest</code> and
            breaks with a bug staging never showed. Both environments "run the same image", by name. They do not run the same
            bytes.
          </p>
        </div>

        <section ref={(el) => { sections.current[1] = el }} className="rung" aria-labelledby="i1">
          <h2 id="i1"><span className="rung-tag">L1</span> Basics: an image is layers plus a config</h2>
          <p>
            An <T id="image">image</T> has two parts: a stack of filesystem <T id="layer">layers</T>, and a config that says
            how to run it (command, environment, user, platform). Your Dockerfile adds a layer only for steps that change
            files; the rest only change the config.
          </p>
          <Recorded title="The config docker run uses" env={ENV} text={rec('01-config')} />
          <Recorded
            title="History and layers"
            env={ENV}
            text={rec('02-layers')}
            predict="The Dockerfile has FROM alpine, ARG, RUN, ENV, USER and CMD. How many layers does the image have, and are any shared with alpine?"
          />
          <p>Two layers: alpine's, reused byte for byte, and the one from <code>RUN</code>. The 0B lines changed only the config.</p>
          <Check
            question="Which Dockerfile instructions add a filesystem layer?"
            onAnswer={() => setAnswered(true)}
            onPass={() => prove(1)}
            options={[
              { id: 'a', label: 'Every instruction', why: 'Recorded: ENV, USER, CMD and ARG show 0B and no layer of their own.' },
              { id: 'b', label: 'Instructions that change files: RUN, COPY, ADD (and the base image\'s own layers)', correct: true, why: 'The rest only edit the config. RootFS.Layers listed two layers for this image.' },
              { id: 'c', label: 'Only FROM', why: 'RUN added a layer here (8.19kB).' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[2] = el }} className="rung" aria-labelledby="i2">
          <h2 id="i2"><span className="rung-tag">L2</span> Practitioner: tags move, digests don't</h2>
          <p>
            A <T id="tag">tag</T> like <code>latest</code> is a name in the <T id="registry">registry</T> that points to an
            image, and a push can point it somewhere else. <code>latest</code> is only the default tag name, not "the newest
            tested version". A <T id="digest">digest</T> (<code>sha256:…</code>) is computed from the image's content, so it
            always means the same bytes.
          </p>
          <Recorded
            title="Push v1 as latest, then v2 as latest"
            env={ENV}
            text={rec('03-tag-vs-digest')}
            predict="v1 and then v2 were pushed as tally:latest. What do docker run tally:latest and docker run tally@<first digest> print?"
          />
          <p className="task">
            <b>Your task:</b> in the lab, change how the deploy script references the image so production is <i>guaranteed</i>{' '}
            to run what staging tested.{' '}
            {proved.has(2) && <b className="done">Done: pinned by digest.</b>}
          </p>
        </section>

        <section ref={(el) => { sections.current[3] = el }} className="rung" aria-labelledby="i3">
          <h2 id="i3"><span className="rung-tag">L3</span> Production: deploy digests, tag for humans</h2>
          <ul>
            <li><b>One tag per build</b> (commit SHA or build number) makes tags meaningful; the digest makes them certain.</li>
            <li><b>Record the digest</b> CI pushed (<code>docker push</code> prints it) and deploy <code>repo@sha256:…</code>. Rollback is redeploying the previous digest.</li>
            <li><b>Pin base images</b> in <code>FROM</code> by digest when builds must be reproducible, and update them on purpose (Production lens).</li>
            <li><b>Ask the running system:</b> <code>docker inspect -f '{'{{.Image}}'}' &lt;container&gt;</code> shows which image a container was created from, whatever tag it was started with.</li>
          </ul>
          <Check
            question="Staging and production both run tally:latest, pulled at different times. How do you prove whether they run the same image?"
            onPass={() => prove(3)}
            options={[
              { id: 'a', label: 'Compare the image ID / digest each container runs', correct: true, why: 'Digests identify content. The tag name says nothing about which push it came from.' },
              { id: 'b', label: 'They use the same tag, so they are the same', why: 'Recorded: the same tag gave v1 and later v2.' },
              { id: 'c', label: 'Compare the image size', why: 'Two different builds can have the same size.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[4] = el }} className="rung" aria-labelledby="i4">
          <h2 id="i4"><span className="rung-tag">L4</span> Senior: manifests, indexes and the OCI layout</h2>
          <p>
            Switch to <b>Under the hood</b>. In the OCI image format, a <i>manifest</i> references the config and each layer by
            digest; an <i>index</i> lists manifests, typically one per platform. The tag points at the top object, and its
            digest covers everything below. Recent BuildKit versions also attach a provenance <i>attestation</i> as an extra
            manifest in the index; the recording shows it with architecture "unknown".
          </p>
          <Recorded title="The index in the registry, and docker save's OCI layout" env={ENV} text={rec('04-manifest')} />
          <Check
            question="Why does a digest guarantee the same image, layers and all?"
            onPass={() => prove(4)}
            options={[
              { id: 'a', label: 'It is a hash of the manifest, which contains the hashes of the config and every layer', correct: true, why: 'Change any byte below and the digests up the chain change.' },
              { id: 'b', label: 'Registries refuse to overwrite digests by policy', why: 'No policy needed: a different content simply has a different digest.' },
              { id: 'c', label: 'It includes the push timestamp', why: 'Digests are computed from content only; time is not part of it.' },
            ]}
          />
          <details className="interview">
            <summary>Interview: “What's the difference between an image tag, an image ID and a digest?”</summary>
            <p>
              A tag is a mutable, human-friendly pointer in a repository. The image ID is the engine's local identifier
              (how it is computed depends on the image store). The repository digest is the hash of the manifest or index in
              a registry, which pins the exact content. Deploy by digest; use tags for discovery.
            </p>
            <p><i>Follow-up:</i> “Why might the same image have different digests in two registries?” If it was re-built or re-packaged (e.g. different compression or attestations), the manifest bytes differ.</p>
          </details>
        </section>

        <p className="draft-note">Draft · technical review pending. Recorded on Docker 29.10.2 with a throwaway local registry; the Monday-to-Friday story in the lab combines those recordings.</p>
      </article>

      <div className="bench-instrument">
        <TagLab style={style} onChange={setStyle} locked={!answered} lens={lens} onLens={setLens} />
      </div>
    </div>
  )
}
