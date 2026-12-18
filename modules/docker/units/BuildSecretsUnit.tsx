import { useRef, useState } from 'react'
import { Check } from '../../../src/engine/Check'
import type { LensId } from '../../../src/engine/Lens'
import { useUnitProgress } from '../../../src/engine/progress'
import { Recorded } from '../../../src/engine/Recorded'
import { RungRail, type Rung } from '../../../src/engine/RungRail'
import { leaks, type Method } from '../sims/secret-leak/model'
import { SecretLab } from '../sims/secret-leak/SecretLab'
import { T } from './T'
import './unit.css'

const raw = import.meta.glob('../recorded/secrets/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const rec = (n: string) => raw[`../recorded/secrets/${n}.txt`]
const ENV = 'Docker 29.10.2 · buildx 0.39.1 · 2026-12-18 · fake token'
const LENS_FOR: Record<Rung, LensId> = { 1: 'surface', 2: 'surface', 3: 'production', 4: 'internals' }

export default function BuildSecretsUnit() {
  const [method, setMethodRaw] = useState<Method>('copy-rm')
  const [lens, setLens] = useState<LensId>('surface')
  const [rung, setRung] = useState<Rung>(1)
  const [answered, setAnswered] = useState(false)
  const [proved, prove] = useUnitProgress('docker/build-secrets')
  const sections = useRef<Record<Rung, HTMLElement | null>>({ 1: null, 2: null, 3: null, 4: null })

  // L2 task: pass the token so that no place in the image contains it.
  const setMethod = (m: Method) => {
    setMethodRaw(m)
    if (leaks(m).length === 0) prove(2)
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
        <h1>Secrets in images</h1>
        <div className="situation panel">
          <p>
            Tally's build downloads a private package, so the Dockerfile copies a <code>.env</code> file with an API token and
            deletes it right after using it, "for safety". The image is pushed to a public repository for a customer demo. A week
            later the token is used from an unknown address. The running container never had the file. The image did.
          </p>
        </div>

        <section ref={(el) => { sections.current[1] = el }} className="rung" aria-labelledby="s1">
          <h2 id="s1"><span className="rung-tag">L1</span> Basics: everything a build step writes ships with the image</h2>
          <p>
            An <T id="image">image</T> keeps every <T id="layer">layer</T> its build created. Deleting a file in a later
            step hides it from containers, but the layer that added it is still part of the image, and anyone who can pull
            the image can unpack it.
          </p>
          <Recorded
            title="Copied in, then deleted"
            env={ENV}
            text={rec('02-copy-then-rm')}
            predict="The Dockerfile copies .env, uses it, and deletes it. ls in a container shows nothing. Is the token in the image?"
          />
          <Check
            question="A Dockerfile does COPY id_rsa /root/.ssh/ and later RUN rm /root/.ssh/id_rsa. Who can read the key?"
            onAnswer={() => setAnswered(true)}
            onPass={() => prove(1)}
            options={[
              { id: 'a', label: 'Nobody: it was deleted', why: 'Recorded: the deleted file was still in one of the image\'s layers.' },
              { id: 'b', label: 'Anyone who can pull the image, by unpacking the layer from the COPY step', correct: true, why: 'The later rm only hides it in the merged view.' },
              { id: 'c', label: 'Only root inside a running container', why: 'Containers do not see it at all; the image\'s layers do contain it.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[2] = el }} className="rung" aria-labelledby="s2">
          <h2 id="s2"><span className="rung-tag">L2</span> Practitioner: build args and ENV leak too</h2>
          <Recorded
            title="Build argument"
            env={ENV}
            text={rec('01-build-arg')}
            predict="The token is passed with --build-arg and only used in a RUN test. Will docker history show it?"
          />
          <Recorded title="ENV" env={ENV} text={rec('03-env')} />
          <p>
            Docker's docs say it directly: build arguments and environment variables are inappropriate for secrets, because
            they persist in the final image. BuildKit has a dedicated mechanism: <code>docker build --secret</code> plus{' '}
            <code>RUN --mount=type=secret</code> makes the secret a file (<code>/run/secrets/&lt;id&gt;</code> by default) for
            that one step.
          </p>
          <Recorded title="A secret mount" env={ENV} text={rec('04-secret-mount')} />
          <p className="task">
            <b>Your task:</b> in the lab, pass the token so that none of the three searches finds it.{' '}
            {proved.has(2) && <b className="done">Done: a secret mount leaves nothing behind.</b>}
          </p>
        </section>

        <section ref={(el) => { sections.current[3] = el }} className="rung" aria-labelledby="s3">
          <h2 id="s3"><span className="rung-tag">L3</span> Production: rotate first, then fix the build</h2>
          <ul>
            <li><b>A leaked secret is leaked</b>: old tags, registry mirrors and machines that pulled the image keep it. Revoke and rotate before anything else (Production lens).</li>
            <li><b>Build-time secrets</b> (package tokens, private git): <code>--secret</code> with <code>RUN --mount=type=secret</code> (as a file, or as an environment variable for that step with <code>env=</code>), or <code>--ssh</code> with <code>RUN --mount=type=ssh</code> for private repositories.</li>
            <li><b>Runtime secrets</b> (database passwords): never in the image. Inject them when the container starts.</li>
            <li><b>Catch it in review</b>: Docker's build check <code>SecretsUsedInArgOrEnv</code> warns when ARG or ENV names look like secrets.</li>
          </ul>
          <Check
            question="A token was passed as --build-arg to images pushed for months. You switch to --secret today. What else must happen?"
            onPass={() => prove(3)}
            options={[
              { id: 'a', label: 'Rotate the token: every old image still shows it in docker history', correct: true, why: 'Fixing future builds does not change images already pushed and pulled.' },
              { id: 'b', label: 'Nothing: new builds are clean', why: 'Old images keep the value; anyone with them can read it.' },
              { id: 'c', label: 'Delete the latest tag', why: 'Older tags, digests and caches still hold it.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[4] = el }} className="rung" aria-labelledby="s4">
          <h2 id="s4"><span className="rung-tag">L4</span> Senior: where each method leaves traces</h2>
          <p>
            Switch to <b>Under the hood</b>. Three different places hold build data: the history (each step's command,
            including build-arg values used by RUN), the config (ENV and other runtime settings) and the layers (files).
            An overlay filesystem deletes a lower-layer file by adding a "whiteout" in an upper layer: the bytes below remain.
            A secret mount is attached to the build container only for that instruction and is not part of the build cache.
          </p>
          <Check
            question="Which build leaves the token in no layer, no history entry and no config field?"
            onPass={() => prove(4)}
            options={[
              { id: 'a', label: 'RUN --mount=type=secret,id=api_token … with docker build --secret id=api_token,src=token.txt', correct: true, why: 'Recorded: 0 in history, 0 in the config, 0 layers.' },
              { id: 'b', label: 'ARG API_TOKEN with --build-arg, used only inside a RUN step', why: 'Recorded: the value appears in docker history.' },
              { id: 'c', label: 'COPY the file, then rm it in the next RUN step', why: 'COPY is its own step; its layer keeps the file. Recorded: one layer contained it.' },
            ]}
          />
          <details className="interview">
            <summary>Interview: “How do you use a private package token during a Docker build without leaking it?”</summary>
            <p>
              BuildKit secret mounts: <code>docker build --secret id=…,src=…</code> and <code>RUN --mount=type=secret,id=…</code>.
              Not ARG (visible in history), not ENV (in the config), not COPY then rm (still in a layer). For git over SSH,{' '}
              <code>--ssh</code> with <code>RUN --mount=type=ssh</code>. If something already leaked, rotate it.
            </p>
            <p><i>Follow-up:</i> “Doesn't a multi-stage build solve this?” It keeps earlier stages out of the final image, but the secret still sits in the build cache and in any stage image you push; a secret mount avoids writing it at all.</p>
          </details>
        </section>

        <p className="draft-note">Draft · technical review pending. Recorded on Docker 29.10.2 with a fake token; the multi-stage follow-up is not recorded.</p>
      </article>

      <div className="bench-instrument">
        <SecretLab method={method} onChange={setMethod} locked={!answered} lens={lens} onLens={setLens} />
      </div>
    </div>
  )
}
