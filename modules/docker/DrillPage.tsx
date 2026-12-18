import { useState } from 'react'
import type { Rung } from '../../src/engine/RungRail'
import { DRILL, type DrillItem } from './drill'
import { docker } from './module'

const RUNGS: Rung[] = [1, 2, 3, 4]
const NAMES: Record<Rung, string> = { 1: 'Basics', 2: 'Practitioner', 3: 'Production', 4: 'Senior' }
const RATINGS = ['Missed it', 'Partly', 'Solid'] as const
const title = (unit: string) => docker.units.find((u) => u.id === unit)?.title ?? unit

// Random sample without replacement (called from event handlers only).
function pick<T>(xs: T[], n: number): T[] {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a.slice(0, n)
}

export default function DrillPage() {
  const [perLevel, setPerLevel] = useState(2)
  const [items, setItems] = useState<DrillItem[]>([])
  const [i, setI] = useState(0)
  const [shown, setShown] = useState(0) // 0 = question only, 1 = answer, 1 + k = k follow-ups revealed
  const [ratings, setRatings] = useState<number[]>([])

  const start = () => {
    setItems(RUNGS.flatMap((r) => pick(DRILL.filter((d) => d.rung === r), perLevel)))
    setI(0)
    setShown(0)
    setRatings([])
  }
  const rate = (score: number) => {
    setRatings([...ratings, score])
    setI(i + 1)
    setShown(0)
  }

  const done = items.length > 0 && i >= items.length
  const d = items[i]

  return (
    <div className="page drill">
      <p className="eyebrow">Docker · Module</p>
      <h1>Interview drill</h1>
      <p className="lead">
        Questions from every unit, from basics to senior. Answer out loud or in the box first, then reveal the model answer
        and its follow-ups, and rate yourself honestly. Every question and answer comes from the units themselves.
      </p>

      {items.length === 0 && (
        <div className="panel drill-setup">
          <label>
            Questions per level{' '}
            <select value={perLevel} onChange={(e) => setPerLevel(Number(e.target.value))}>
              {[1, 2, 3, 5].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>{' '}
          <button type="button" className="clay-btn primary" onClick={start}>Start</button>
          <p><small>The pool has {RUNGS.map((r) => `${DRILL.filter((x) => x.rung === r).length} at L${r}`).join(', ')}. Level 2 is mostly proved by lab tasks, so it has few questions.</small></p>
        </div>
      )}

      {d && !done && (
        <section className="panel drill-card" aria-live="polite">
          <p className="eyebrow">Question {i + 1} of {items.length} · L{d.rung} {NAMES[d.rung]} · {title(d.unit)}</p>
          <h2>{d.q}</h2>
          <label className="sr-only" htmlFor="drill-answer">Your answer</label>
          <textarea key={i} id="drill-answer" rows={3} placeholder="Your answer (not saved)…" />
          {shown === 0 && <p><button type="button" className="clay-btn" onClick={() => setShown(1)}>Show the model answer</button></p>}
          {shown >= 1 && <p className="drill-answer"><b>Model answer:</b> {d.a}</p>}
          {shown >= 1 && d.followUps.slice(0, shown - 1).map((f) => (
            <p key={f.q} className="drill-answer"><i>Follow-up: “{f.q}”</i> {f.a}</p>
          ))}
          {shown >= 1 && shown - 1 < d.followUps.length && (
            <p><button type="button" className="clay-btn" onClick={() => setShown(shown + 1)}>Follow-up: “{d.followUps[shown - 1].q}” (answer first, then reveal)</button></p>
          )}
          {shown >= 1 && (
            <fieldset className="drill-rate">
              <legend>How did you do?</legend>
              {RATINGS.map((r, score) => <button key={r} type="button" className="clay-btn" onClick={() => rate(score)}>{r}</button>)}
            </fieldset>
          )}
          <p><small><a href={`#/docker/${d.unit}`}>Open the unit</a></small></p>
        </section>
      )}

      {done && (
        <section className="panel drill-card" aria-live="polite">
          <h2>Your level profile</h2>
          <table className="drill-profile">
            <thead><tr><th scope="col">Level</th><th scope="col">Score</th></tr></thead>
            <tbody>
              {RUNGS.map((r) => {
                const idx = items.map((x, k) => (x.rung === r ? k : -1)).filter((k) => k >= 0)
                const got = idx.reduce((s, k) => s + ratings[k], 0)
                return (
                  <tr key={r}>
                    <th scope="row">L{r} {NAMES[r]}</th>
                    <td>{idx.length ? `${Math.round((100 * got) / (2 * idx.length))}% (${idx.length} questions)` : 'no questions'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {ratings.some((x) => x < 2) && (
            <>
              <h3>Revisit</h3>
              <ul>
                {[...new Set(items.filter((_, k) => ratings[k] < 2).map((x) => x.unit))].map((u) => (
                  <li key={u}><a href={`#/docker/${u}`}>{title(u)}</a></li>
                ))}
              </ul>
            </>
          )}
          <button type="button" className="clay-btn primary" onClick={start}>New drill</button>
        </section>
      )}
    </div>
  )
}
