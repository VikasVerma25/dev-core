import './engine.css'

export type LensId = 'surface' | 'production' | 'internals'

const LENSES: { id: LensId; label: string }[] = [
  { id: 'surface', label: 'Surface' },
  { id: 'production', label: 'Production' },
  { id: 'internals', label: 'Under the hood' },
]

export function LensSwitch({ value, onChange }: { value: LensId; onChange: (l: LensId) => void }) {
  return (
    <div className="lens" role="group" aria-label="Lens">
      {LENSES.map((l, i) => (
        <button
          key={l.id}
          type="button"
          className="clay-btn"
          aria-pressed={value === l.id}
          aria-keyshortcuts={String(i + 1)}
          onClick={() => onChange(l.id)}
        >
          {l.label}
          <kbd aria-hidden="true">{i + 1}</kbd>
        </button>
      ))}
    </div>
  )
}
