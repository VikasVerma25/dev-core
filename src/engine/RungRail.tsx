import { useUnitContext } from './UnitContext'
import './engine.css'

export type Rung = 1 | 2 | 3 | 4
const RUNG_NAMES: Record<Rung, string> = { 1: 'Basics', 2: 'Practitioner', 3: 'Production', 4: 'Senior' }

// Inside a unit page (UnitContext) the rail also shows the part's units and the module pages; elsewhere just the levels.
export function RungRail({ current, proved, onJump }: { current: Rung; proved: Set<Rung>; onJump: (r: Rung) => void }) {
  const ctx = useUnitContext()
  const next = ([1, 2, 3, 4] as Rung[]).find((r) => !proved.has(r))
  const levels = (
    <nav className="rail" aria-label="Level">
      {ctx && <p className="rail-label">Levels</p>}
      {([1, 2, 3, 4] as Rung[]).map((r) => (
        <button
          key={r}
          type="button"
          className="rail-rung"
          aria-current={current === r ? 'step' : undefined}
          data-proved={proved.has(r) || undefined}
          data-next={next === r || undefined}
          onClick={() => onJump(r)}
        >
          <span className="rail-dot" aria-hidden />
          <span>
            <span className="rail-name">L{r} · {RUNG_NAMES[r]}</span>
            {ctx?.unit.ladder && <span className="rail-note" title={ctx.unit.ladder[`L${r}`]}>{ctx.unit.ladder[`L${r}`]}</span>}
            {proved.has(r) && <span className="sr-only"> (proved)</span>}
          </span>
        </button>
      ))}
    </nav>
  )
  if (!ctx) return levels
  const { mod, unit } = ctx
  const base = `#/${mod.id}`
  return (
    <div className="rail-wrap">
      <nav className="rail-units" aria-label="Units in this part">
        <p className="rail-label">{String(mod.parts.indexOf(unit.part) + 1).padStart(2, '0')} · {unit.part}</p>
        {mod.units.filter((u) => u.part === unit.part).map((u) => (
          <a key={u.id} href={`${base}/${u.id}`} aria-current={u.id === unit.id ? 'page' : undefined}>{u.title}</a>
        ))}
      </nav>
      {levels}
      <nav className="rail-foot" aria-label="Module pages">
        <a href={`${base}/glossary`}>Glossary</a>
        {mod.pages?.map((p) => <a key={p.id} href={`${base}/${p.id}`}>{p.title}</a>)}
      </nav>
    </div>
  )
}
