import './engine.css'

export type Rung = 1 | 2 | 3 | 4
const RUNG_NAMES: Record<Rung, string> = { 1: 'Basics', 2: 'Practitioner', 3: 'Production', 4: 'Senior' }

export function RungRail({ current, proved, onJump }: { current: Rung; proved: Set<Rung>; onJump: (r: Rung) => void }) {
  return (
    <nav className="rail" aria-label="Level">
      {([1, 2, 3, 4] as Rung[]).map((r) => (
        <button
          key={r}
          type="button"
          className="rail-rung"
          aria-current={current === r ? 'step' : undefined}
          data-proved={proved.has(r) || undefined}
          onClick={() => onJump(r)}
        >
          <span className="rail-dot" aria-hidden />
          <span>
            L{r} <small>{RUNG_NAMES[r]}</small>
            {proved.has(r) && <span className="sr-only"> (proved)</span>}
          </span>
        </button>
      ))}
    </nav>
  )
}
