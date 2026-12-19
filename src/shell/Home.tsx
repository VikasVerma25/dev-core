import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { useProgress } from '../engine/progress'
import { useLastVisit } from '../engine/visits'
import { MODULES, PLANNED_TOPICS } from '../modules'
import { levelsProved, nextRung, partNo, provedRungs, readyUnits, relTime, resumeTarget, RUNGS } from './stats'
import { useTheme } from './theme'
import type { ModuleMeta } from './types'
import './home.css'

const TRACKS = ['Languages', 'Backend', 'AI', 'Infrastructure', 'Data']
const PRACTICE_BLURB: Record<string, string> = {
  drill: "Questions taken from every unit's checks, with follow-ups",
  'field-guide': 'Recorded error messages, first check, unit',
}

const Arrow = () => (
  <svg className="icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4" /></svg>
)

export default function Home() {
  const progress = useProgress()
  const visit = useLastVisit()
  const [theme] = useTheme()
  const accent = (m: ModuleMeta) => (m.theme ? m.theme.accent[theme] : 'var(--acc)')
  const total = MODULES.reduce((n, m) => n + readyUnits(m).length * 4, 0)
  const done = MODULES.reduce((n, m) => n + levelsProved(progress, m), 0)
  const [now] = useState(() => new Date())
  const date = now.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '').toUpperCase()
  const target = resumeTarget(MODULES, progress, visit)
  const fresh = done === 0 && !visit

  return (
    <div className="home">
      <section className="hero">
        <div className="hero-text">
          <p className="mono-line">{date} · {done} OF {total} LEVELS PROVED · {MODULES.length} MODULE{MODULES.length === 1 ? '' : 'S'} LIVE, {PLANNED_TOPICS.length} PLANNED</p>
          <h1 className="display">Learn how the tools <i>really</i> work.</h1>
          <p className="lead">Start from a real problem, play with the mechanism, break it, fix it. Every topic goes from basics to senior level.</p>
        </div>
        {target && (
          <a className="resume" href={`#/${target.mod.id}/${target.unit.id}`} style={{ '--acc': accent(target.mod) } as CSSProperties}
            aria-label={`${fresh ? 'Start with' : 'Resume'}: ${target.unit.title}${target.rung ? `, level ${target.rung}` : ''}. ${target.unit.situation}`}>
            <div className="resume-head">
              <p className="mono-line"><span className="sq" />{target.mod.title} / {target.unit.part}{target.at && <span className="when">{relTime(target.at)}</span>}</p>
              <span className="display resume-title">{fresh ? <>Start with <i>{target.unit.title}</i></> : target.unit.title}</span>
              <span className="resume-sit">{target.unit.situation}</span>
            </div>
            <div className="resume-body">
              <div className="ticks4">
                {RUNGS.map((r) => {
                  const p = provedRungs(progress, target.mod, target.unit).includes(r)
                  const next = target.rung === r
                  return (
                    <div key={r} data-state={p ? 'proved' : next ? 'next' : undefined}>
                      <span />
                      <code>L{r}{p ? ' ✓' : next && !fresh ? ' NEXT' : ''}</code>
                    </div>
                  )
                })}
              </div>
              <div className="resume-go">
                <span>{target.rung && target.unit.ladder ? `${fresh ? 'First' : 'Next'}: ${target.unit.ladder[`L${target.rung}`]}` : 'Every level proved'}</span>
                <span className="clay-btn primary">{fresh ? 'Start' : 'Resume'}{target.rung ? ` L${target.rung}` : ''}<Arrow /></span>
              </div>
            </div>
          </a>
        )}
      </section>

      <Landscape />

      <section className="home-grid">
        <div className="ledgers">
          {MODULES.map((m) => <Ledger key={m.id} mod={m} />)}
        </div>
        <div className="practice">
          <h2>Practice</h2>
          {MODULES.flatMap((m) => [
            ...(m.pages ?? []).map((p) => ({ key: `${m.id}/${p.id}`, href: `#/${m.id}/${p.id}`, title: p.title, count: p.count, blurb: PRACTICE_BLURB[p.id] ?? `${m.title} · ${p.title}` })),
            { key: `${m.id}/glossary`, href: `#/${m.id}/glossary`, title: 'Glossary', count: Object.keys(m.glossary).length, blurb: `Every ${m.title} term, what it is and why it exists` },
          ]).map((r) => (
            <a key={r.key} className="practice-row" href={r.href}>
              <span className="display count">{r.count ?? '—'}</span>
              <span><b>{r.title}</b><small>{r.blurb}</small></span>
              <Arrow />
            </a>
          ))}
        </div>
      </section>
    </div>
  )
}

interface LNode { id: string; title: string; track: string; motif: string; accent: string; needs: string[]; mod?: ModuleMeta }

const NODES: LNode[] = [
  ...MODULES.map((m) => ({ id: m.id, title: m.title, track: m.track, motif: m.theme?.motif ?? '', accent: 'var(--acc)', needs: [] as string[], mod: m })),
  ...PLANNED_TOPICS.map((t) => ({ ...t, needs: [...t.needs, ...(t.links ?? [])] })),
]
const BY_ID = new Map(NODES.map((n) => [n.id, n]))
const TRACK_LIST = [...TRACKS, ...new Set(NODES.map((n) => n.track).filter((t) => !TRACKS.includes(t)))]
const EDGES = NODES.flatMap((n) => n.needs.filter((d) => BY_ID.has(d)).map((d) => ({ from: d, to: n.id })))

function Landscape() {
  const progress = useProgress()
  const [theme] = useTheme()
  const canvas = useRef<HTMLDivElement>(null)
  const els = useRef(new Map<string, HTMLElement>())
  const [paths, setPaths] = useState<{ d: string; live: boolean; k: string }[]>([])

  const accentOf = (n: LNode) => (n.mod?.theme ? n.mod.theme.accent[theme] : n.accent)
  // Within a column, a topic sits right after the one it builds on, so same-column edges stay short.
  const column = (track: string) => {
    const col = NODES.filter((n) => n.track === track)
    const live = col.filter((n) => n.mod)
    const rest = col.filter((n) => !n.mod)
    const out = [...live]
    for (const n of rest) {
      const i = out.findIndex((o) => n.needs.includes(o.id))
      out.splice(i < 0 ? out.length : i + 1, 0, n)
    }
    return out
  }

  useLayoutEffect(() => {
    const c = canvas.current
    if (!c) return
    const measure = () => {
      const o = c.getBoundingClientRect()
      const next = EDGES.flatMap((e) => {
        const a = els.current.get(e.from)?.getBoundingClientRect()
        const b = els.current.get(e.to)?.getBoundingClientRect()
        if (!a || !b || !a.width) return []
        const A = { l: a.left - o.left, r: a.right - o.left, t: a.top - o.top, b: a.bottom - o.top }
        const B = { l: b.left - o.left, r: b.right - o.left, t: b.top - o.top, b: b.bottom - o.top }
        let d: string
        if (A.r < B.l - 4) { const x = (A.r + B.l) / 2, ya = (A.t + A.b) / 2, yb = (B.t + B.b) / 2; d = `M${A.r} ${ya} C${x} ${ya} ${x} ${yb} ${B.l} ${yb}` }
        else if (A.b <= B.t) d = `M${(A.l + A.r) / 2} ${A.b} L${(B.l + B.r) / 2} ${B.t}`
        else d = `M${(A.l + A.r) / 2} ${A.t} L${(B.l + B.r) / 2} ${B.b}`
        return [{ d, live: !!BY_ID.get(e.from)?.mod && !!BY_ID.get(e.to)?.mod, k: e.from + e.to }]
      })
      setPaths(next)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(c)
    els.current.forEach((el) => ro.observe(el)) // a node can grow without the canvas resizing
    document.fonts?.ready.then(measure) // webfonts swap in after first paint and move the nodes
    return () => ro.disconnect()
  }, [])

  return (
    <section className="landscape-sec" aria-labelledby="land">
      <div className="sec-head">
        <h2 id="land">Technology landscape</h2>
        <span className="sub">Lines are prerequisites from each module plan. Pick a node to open it.</span>
        <span className="legend" aria-hidden="true"><span>━ live</span><span>┅ planned</span></span>
      </div>
      <div className="land" ref={canvas}>
        <svg className="land-edges" aria-hidden="true">
          {paths.map((p) => <path key={p.k} d={p.d} data-live={p.live || undefined} />)}
        </svg>
        {TRACK_LIST.map((t) => (
          <div key={t} className="land-col">
            <h3>{t.toUpperCase()}</h3>
            <ul>
              {column(t).map((n) => {
                const m = n.mod
                const needs = n.needs.map((d) => BY_ID.get(d)?.title).filter(Boolean).join(', ')
                const units = m ? readyUnits(m) : []
                const prov = m ? levelsProved(progress, m) : 0
                return (
                  <li key={n.id}>
                    <a
                      ref={(el) => { if (el) els.current.set(n.id, el); else els.current.delete(n.id) }}
                      className="node" data-live={m ? '' : undefined} href={`#/${n.id}`} style={{ '--node': accentOf(n) } as CSSProperties}
                      aria-label={m ? `${n.title}, live, ${units.length} units, ${prov} of ${units.length * 4} levels proved` : `${n.title}, planned${needs ? `, needs ${needs}` : ', no prerequisites'}`}
                    >
                      {m ? (
                        <>
                          <span className="node-top"><span className="display">{n.title}</span><code>LIVE · {n.motif.toUpperCase()}</code></span>
                          <span className="strip" aria-hidden="true">
                            {units.map((u) => { const k = provedRungs(progress, m, u).length; return <span key={u.id} data-state={k === 4 ? 'proved' : k ? 'wip' : undefined} /> })}
                          </span>
                          <code className="node-meta">{units.length} units · {prov} / {units.length * 4} levels · {m.parts.length} parts</code>
                        </>
                      ) : (
                        <>
                          <span className="node-name"><span className="sq" />{n.title}</span>
                          <code className="node-meta">{n.motif.toLowerCase()} · {needs ? `needs ${needs}` : 'planned'}</code>
                        </>
                      )}
                    </a>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}

function Ledger({ mod }: { mod: ModuleMeta }) {
  const progress = useProgress()
  return (
    <>
      <h2>{mod.title} ledger</h2>
      <div className="table-scroll">
        <table className="ledger">
          <thead>
            <tr><th scope="col">PART</th><th scope="col">UNITS</th><th scope="col">LEVELS PROVED</th><th scope="col" className="r">STATE</th></tr>
          </thead>
          <tbody>
            {mod.parts.map((part) => {
              const us = mod.units.filter((u) => u.part === part && u.status !== 'planned')
              const n = us.length * 4
              const p = levelsProved(progress, mod, us)
              const cur = us.some((u) => provedRungs(progress, mod, u).length > 0 && nextRung(progress, mod, u))
              return (
                <tr key={part}>
                  <th scope="row">{partNo(mod, part)} · {part}</th>
                  <td>{us.length}</td>
                  <td>
                    <div className="bar" role="img" aria-label={`${p} of ${n} levels proved`}>
                      <div data-cur={(cur && p < n) || undefined} style={{ width: n ? `${(p / n) * 100}%` : 0 }} />
                    </div>
                  </td>
                  <td className="r state" data-done={(n > 0 && p === n) || undefined}>{p} / {n}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}
