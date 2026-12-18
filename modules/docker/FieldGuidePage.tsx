import { useState } from 'react'
import { AREAS, GUIDE } from './fieldguide'
import { docker } from './module'

const title = (unit: string) => docker.units.find((u) => u.id === unit)?.title ?? unit
const low = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim()

export default function FieldGuidePage() {
  const [q, setQ] = useState('')
  const query = low(q)
  // Match either way: a short search term inside the error, or a whole pasted error line containing the known text.
  const hits = GUIDE.filter((e) => !query || low(`${e.says} ${e.means} ${e.exit ?? ''}`).includes(query) || query.includes(low(e.says)))

  return (
    <div className="page wide fieldguide">
      <p className="eyebrow">Docker · Module</p>
      <h1>Field guide</h1>
      <p className="lead">
        Paste an error or type an exit code. Every message below is exactly what Docker or the app printed in a recorded
        run (Docker 29.10.2), with what it means, the first thing to check, and the unit that explains it.
      </p>
      <label className="search">
        <span className="sr-only">Search errors</span>
        <input type="search" placeholder="Paste an error or type 137…" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      <p role="status"><small>{hits.length} of {GUIDE.length} entries</small></p>

      {AREAS.map((area) => {
        const rows = hits.filter((e) => e.area === area)
        if (!rows.length) return null
        return (
          <section key={area}>
            <h2>{area}</h2>
            <dl className="fg-list">
              {rows.map((e) => (
                <div key={e.says} className="fg-entry panel">
                  <dt><code>{e.says}</code>{e.exit !== undefined && <span className="fg-exit">exit {e.exit}</span>}</dt>
                  <dd>
                    <p>{e.means}</p>
                    <p><i>First check:</i> <code>{e.check}</code></p>
                    <p><a href={`#/docker/${e.unit}`}>{title(e.unit)} →</a></p>
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        )
      })}
    </div>
  )
}
