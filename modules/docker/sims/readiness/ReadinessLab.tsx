import { LensSwitch, type LensId } from '../../../../src/engine/Lens'
import { Recorded } from '../../../../src/engine/Recorded'
import { ITEMS, score, type State, type Where } from './model'
import '../packet-path/packet.css'
import '../data-survival/storage.css'

const raw = import.meta.glob('../../recorded/production/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const file = (n: string) => raw[`../../recorded/production/${n}.txt`]
const ENV = 'Docker 29.10.2 · buildx v0.39.1 · 2026-12-18'
const WHERE: Record<Where, string> = { image: 'In the image', run: 'At run time', pipeline: 'In the pipeline' }
const MARK: Record<State, string> = { pass: 'yes', partial: 'partly', fail: 'no' }
const REC: Record<Where, string> = { image: '01-review', run: '02-run-limits', pipeline: '03-sbom' }

export function ReadinessLab({ side, onSide, where, onWhere, locked, lens, onLens }: {
  side: 'before' | 'after'
  onSide: (s: 'before' | 'after') => void
  where: Where
  onWhere: (w: Where) => void
  locked: boolean
  lens: LensId
  onLens: (l: LensId) => void
}) {
  return (
    <section className="panel lab readinesslab" aria-label="Readiness review lab" data-locked={locked || undefined}>
      <header className="lab-head">
        <h2>Review: is Tally ready for customers?</h2>
        <span className="badge recorded" title="Every yes/no below was recorded, except the scan row">Matches a recording</span>
        <LensSwitch value={lens} onChange={onLens} />
      </header>

      <div className="lab-body" inert={locked || undefined}>
        <fieldset className="pk-controls">
          <legend>Image</legend>
          {(['before', 'after'] as const).map((s) => (
            <button key={s} type="button" className="clay-btn" aria-pressed={side === s} onClick={() => onSide(s)}>
              {s === 'before' ? 'Dockerfile.ordered (before)' : 'Dockerfile.prod (after)'}
            </button>
          ))}
        </fieldset>
        <fieldset className="pk-controls">
          <legend>Evidence</legend>
          {(Object.keys(WHERE) as Where[]).map((w) => (
            <button key={w} type="button" className="clay-btn" aria-pressed={where === w} onClick={() => onWhere(w)}>{WHERE[w]}</button>
          ))}
        </fieldset>

        <div className="canvas">
          <div className="table-wrap">
            <table className="st-grid">
              <thead>
                <tr><th scope="col">check</th><th scope="col">how</th><th scope="col">{side}</th></tr>
              </thead>
              <tbody>
                {ITEMS.filter((i) => i.where === where).map((i) => (
                  <tr key={i.id}>
                    <th scope="row">{i.unit ? <a href={`#/docker/${i.unit}`}>{i.label}</a> : i.label}</th>
                    <td><code>{i.check}</code></td>
                    <td><span className="st-cell" data-kept={i[side] === 'pass' || undefined} title={i.note}>{MARK[i[side]]}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="pk-why" role="status" data-ok={side === 'after' || undefined}>
            {score(side)} of {ITEMS.length} checks pass. {side === 'after' ? 'Still open: the user\'s group, and scanning.' : 'Nothing is pinned, limited or checked.'}
          </p>
        </div>

        <Recorded title={`Recording: ${REC[where]}`} env={ENV} text={file(REC[where])} />

        {lens === 'production' && (
          <div className="canvas internals">
            <ul>
              {ITEMS.filter((i) => i.where === where).map((i) => <li key={i.id}><b>{i.label}:</b> {i.note}</li>)}
            </ul>
          </div>
        )}

        {lens === 'internals' && (
          <div className="canvas internals">
            <p><b>Where each control lives.</b> Image settings (user, health check) travel with the image. Run-time settings (read-only, capabilities, limits, logging, restart) belong to whoever starts it: <code>docker run</code> flags, a compose file, or a Kubernetes pod spec, which has its own fields (<code>securityContext</code>, <code>resources</code>). An image that works read-only, as non-root, with no capabilities, lets the platform enforce all of them.</p>
          </div>
        )}
      </div>
    </section>
  )
}
