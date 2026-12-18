import { LensSwitch, type LensId } from '../../../../src/engine/Lens'
import { Recorded } from '../../../../src/engine/Recorded'
import { EVENTS, fate, STORES, type Event, type Store } from './model'
import './storage.css'

const raw = import.meta.glob('../../recorded/storage/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const file = (n: string) => raw[`../../recorded/storage/${n}.txt`]
const ENV = 'Docker 29.10.2 · overlayfs · 2026-12-18'
const REC: Partial<Record<Store, string>> = { layer: '01-writable-layer', named: '02-named-volume', anonymous: '03-anonymous', bind: '04-populate-vs-hide', tmpfs: '05-tmpfs' }

export interface StorageCfg { store: Store; event: Event }

export function StorageLab({ cfg, onChange, locked, lens, onLens }: {
  cfg: StorageCfg
  onChange: (c: StorageCfg) => void
  locked: boolean
  lens: LensId
  onLens: (l: LensId) => void
}) {
  const f = fate(cfg.store, cfg.event)
  const rec = REC[cfg.store]
  const stores = Object.keys(STORES) as Store[]
  const events = Object.keys(EVENTS) as Event[]

  return (
    <section className="panel lab storagelab" aria-label="Data survival lab" data-locked={locked || undefined}>
      <header className="lab-head">
        <h2>Does the order survive?</h2>
        <span className="badge recorded" title="Every store has a recording; the table follows the documented rules">Composed from recordings</span>
        <LensSwitch value={lens} onChange={onLens} />
      </header>

      <div className="lab-body" inert={locked || undefined}>
        <div className="canvas">
          <div className="file-title">Tally writes order-42 to /data, then… (pick a cell)</div>
          <div className="table-wrap">
            <table className="st-grid">
              <thead>
                <tr><th scope="col">written to</th>{events.map((e) => <th key={e} scope="col">{EVENTS[e]}</th>)}</tr>
              </thead>
              <tbody>
                {stores.map((s) => (
                  <tr key={s}>
                    <th scope="row">{STORES[s].label}</th>
                    {events.map((e) => {
                      const k = fate(s, e).kept
                      return (
                        <td key={e}>
                          <button type="button" className="st-cell" data-kept={k || undefined} aria-pressed={cfg.store === s && cfg.event === e} onClick={() => onChange({ store: s, event: e })}>
                            {k ? 'kept' : 'lost'}
                          </button>
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="st-why" role="status" data-kept={f.kept || undefined}>
            <b>{STORES[cfg.store].label}, after {EVENTS[cfg.event]}: {f.kept ? 'kept' : 'lost'}.</b> {f.why} <i>Lives in: {f.where}.</i>
          </p>
        </div>

        {rec && <Recorded title={`Recording: ${rec}`} env={ENV} text={file(rec)} />}

        {lens === 'production' && (
          <div className="canvas internals">
            <p><b>Databases get named volumes</b> (or a bind mount you back up). Back up a volume by mounting it into a throwaway container and archiving it, e.g. <code>docker run --rm --volumes-from db -v $(pwd):/backup alpine tar cf /backup/db.tar /var/lib/postgresql/data</code> (the pattern from Docker's docs).</p>
            <p>Anonymous volumes left by <code>docker rm</code> pile up unseen. <code>docker volume ls</code> shows them as long random names.</p>
          </div>
        )}

        {lens === 'internals' && (
          <div className="canvas internals">
            <p><b>First mount fills the volume:</b> an empty volume mounted over a directory that has files in the image gets a copy of them (<code>volume-nocopy</code> turns this off). A bind mount never does: it hides what the image had there.</p>
            <Recorded title="Volume filled from the image vs bind mount hiding it" env={ENV} text={file('04-populate-vs-hide')} />
          </div>
        )}
      </div>
    </section>
  )
}
