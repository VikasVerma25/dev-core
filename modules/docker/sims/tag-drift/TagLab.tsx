import { LensSwitch, type LensId } from '../../../../src/engine/Lens'
import { Recorded } from '../../../../src/engine/Recorded'
import { play, STORY, type RefStyle } from './model'
import '../packet-path/packet.css'
import './tag.css'

const raw = import.meta.glob('../../recorded/image-anatomy/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const file = (n: string) => raw[`../../recorded/image-anatomy/${n}.txt`]
const ENV = 'Docker 29.10.2 · local registry:2 · 2026-12-18'
const STYLES: Record<RefStyle, string> = { latest: 'tally:latest', version: 'tally:v1', digest: 'tally@sha256:…' }

export function TagLab({ style, onChange, locked, lens, onLens }: {
  style: RefStyle
  onChange: (s: RefStyle) => void
  locked: boolean
  lens: LensId
  onLens: (l: LensId) => void
}) {
  const deploys = play(style)
  const drift = new Set(deploys.map((d) => d.runs)).size > 1

  return (
    <section className="panel lab taglab" aria-label="Tag drift lab" data-locked={locked || undefined}>
      <header className="lab-head">
        <h2>Which tally runs where?</h2>
        <span className="badge recorded" title="Tag moves and digest pinning were recorded against a local registry; the story combines them">Composed from recordings</span>
        <LensSwitch value={lens} onChange={onLens} />
      </header>

      <div className="lab-body" inert={locked || undefined}>
        <fieldset className="pk-controls">
          <legend>The deploy script references the image as</legend>
          {(Object.keys(STYLES) as RefStyle[]).map((s) => (
            <button key={s} type="button" className="clay-btn" aria-pressed={style === s} onClick={() => onChange(s)}>{STYLES[s]}</button>
          ))}
        </fieldset>

        <div className="canvas">
          <div className="file-title">Monday to Friday · production deploys the version approved in staging (v1)</div>
          <ol className="tag-steps">
            {STORY.map((s, i) => {
              if (s.kind === 'push') return <li key={i} className="tag-push">CI pushes <b>{s.version}</b> as {s.tags.map((t) => <code key={t}>{t}</code>)}</li>
              const d = deploys[STORY.slice(0, i).filter((x) => x.kind === 'deploy').length]
              return (
                <li key={i} className="tag-deploy" data-bad={d.runs !== 'v1' || undefined}>
                  {d.env} pulls <code>{d.ref}</code> → runs <b>{d.runs}</b>
                </li>
              )
            })}
          </ol>
          <p className="pk-why" role="status" data-ok={!drift || undefined}>
            {drift
              ? 'latest moved between the two deploys: production runs v2, which nobody tested. The tag name did not change; what it points to did.'
              : style === 'digest'
                ? 'A digest is the hash of the image itself. It cannot point anywhere else, so both environments run exactly the tested bytes.'
                : 'A version tag stays put only as long as nobody re-pushes it. That is a convention; a digest is a guarantee.'}
          </p>
        </div>

        <Recorded title="Recording: one tag, two pushes" env={ENV} text={file('03-tag-vs-digest')} />

        {lens === 'production' && (
          <div className="canvas internals">
            <p><b>Deploy what you tested.</b> Record the digest CI produced (<code>docker push</code> prints it) and deploy <code>repo@sha256:…</code>, or a unique tag per build (a commit SHA). Keep <code>latest</code> for humans trying things out.</p>
            <p>The same applies to <code>FROM</code>: <code>FROM alpine:3.21</code> can change under you when the maintainers publish a patch; pin with <code>FROM alpine:3.21@sha256:…</code> when builds must be reproducible, and update the pin deliberately.</p>
          </div>
        )}

        {lens === 'internals' && (
          <div className="canvas internals">
            <p><b>What a digest names:</b> a tag points to a manifest (or an index of manifests). The manifest lists the config and the layers by their digests, so its own digest covers everything. Here the registry holds an index with the image manifest and an attestation manifest (build provenance, platform "unknown").</p>
            <Recorded title="The index behind tally:latest" env={ENV} text={file('04-manifest')} />
          </div>
        )}
      </div>
    </section>
  )
}
