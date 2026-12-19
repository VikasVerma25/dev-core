import { useProgress } from '../engine/progress'
import { useLastVisit } from '../engine/visits'
import { partNeeds, partNo, provedRungs, readyUnits, resumeTarget, RUNGS } from './stats'
import type { ModuleMeta } from './types'
import './module.css'

// Recorded runs carry an env.txt ("engine=29.10.2 …"); the newest line of evidence for "recorded on".
const ENVS = import.meta.glob('../../modules/*/recorded/*/env.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const recordedOn = (mod: ModuleMeta) => {
  const f = Object.entries(ENVS).find(([k]) => k.includes(`/modules/${mod.id}/`))
  return f?.[1].match(/^engine=(\d+\.\d+)/m)?.[1]
}

export default function ModuleHome({ mod }: { mod: ModuleMeta }) {
  const Map = mod.Map
  const progress = useProgress()
  const visit = useLastVisit()
  const target = resumeTarget([mod], progress, visit && visit.module === mod.id ? visit : null)
  const current = visit?.module === mod.id ? mod.units.find((u) => u.id === visit.unit) : undefined
  const env = recordedOn(mod)
  const stats = [
    [readyUnits(mod).length, 'UNITS'],
    [mod.parts.length, 'PARTS'],
    [Object.keys(mod.glossary).length, 'TERMS'],
    ...(env ? [[env, 'RECORDED ON']] : []),
  ]
  const part = current?.part ?? target?.unit.part

  return (
    <div className="modhome">
      <header className="mod-head">
        <div>
          <p className="mono-line">{mod.track.toUpperCase()} · MODULE 01 · {(mod.theme?.motif ?? '').toUpperCase()}</p>
          <h1 className="display">{mod.title}</h1>
          <p className="lead">{mod.tagline}</p>
          {target && (
            <a className="clay-btn primary" href={`#/${mod.id}/${target.unit.id}`}>
              Resume · {target.unit.title}{target.rung ? ` L${target.rung}` : ''}
              <svg className="icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4" /></svg>
            </a>
          )}
        </div>
        {mod.Hero && <mod.Hero />}
        <dl className="mod-stats">
          {stats.map(([n, label]) => (
            <div key={label}><dd className="display">{n}</dd><dt>{label}</dt></div>
          ))}
        </dl>
      </header>

      {Map && (
        <section aria-labelledby="mech">
          <div className="sec-head">
            <h2 id="mech">The mechanism</h2>
            <span className="sub">Every part of the host is a door into the unit that explains it.</span>
          </div>
          <Map units={mod.units} />
        </section>
      )}

      <section aria-labelledby="route">
        <div className="sec-head">
          <h2 id="route">The route</h2>
          <span className="sub">{mod.parts.length} parts. Each needs the parts named under it; every unit climbs L1 → L4.</span>
          <span className="legend" aria-hidden="true"><span className="k proved">proved</span><span className="k next">next</span><span className="k">open</span></span>
        </div>
        <ol className="route">
          {mod.parts.map((p) => {
            const us = mod.units.filter((u) => u.part === p)
            const ready = us.filter((u) => u.status !== 'planned')
            const done = ready.length > 0 && ready.every((u) => provedRungs(progress, mod, u).length === 4)
            return (
              <li key={p} className="station" data-state={done ? 'done' : p === part ? 'now' : undefined}>
                <span className="st-rail" aria-hidden="true"><span /></span>
                <code className="st-needs">{partNo(mod, p)} · {partNeeds(mod, p)}</code>
                <h3>{p}</h3>
                <ul>
                  {us.map((u) => {
                    const pr = provedRungs(progress, mod, u)
                    return (
                      <li key={u.id} data-status={u.status} data-current={u.id === current?.id || undefined}>
                        <a href={`#/${mod.id}/${u.id}`} title={u.situation}>
                          <span>{u.title}</span>
                          {u.status === 'planned' ? (
                            <small>later</small>
                          ) : (
                            <span className="ticks" role="img" aria-label={`Levels proved: ${pr.map((r) => `L${r}`).join(', ') || 'none'}`}>
                              {RUNGS.map((r) => <i key={r} data-proved={pr.includes(r) || undefined} />)}
                            </span>
                          )}
                        </a>
                      </li>
                    )
                  })}
                </ul>
              </li>
            )
          })}
        </ol>
      </section>
    </div>
  )
}
