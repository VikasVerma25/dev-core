import { useState, type ReactNode } from 'react'
import './engine.css'

export interface Option {
  id: string
  label: ReactNode
}

// Multi-select prediction. Locks once committed; the parent reveals the truth and compares.
export function Predict({
  question,
  options,
  committed,
  onCommit,
}: {
  question: ReactNode
  options: Option[]
  committed: Set<string> | null
  onCommit: (picked: Set<string>) => void
}) {
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const locked = committed !== null
  const toggle = (id: string) => {
    const next = new Set(picked)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setPicked(next)
  }
  return (
    <fieldset className="predict" disabled={locked}>
      <legend>
        <span className="predict-tag">Your prediction</span> {question}
      </legend>
      {options.map((o) => (
        <label key={o.id} className="predict-opt">
          <input type="checkbox" checked={(committed ?? picked).has(o.id)} onChange={() => toggle(o.id)} />
          {o.label}
        </label>
      ))}
      {!locked && (
        <button type="button" className="clay-btn primary" onClick={() => onCommit(picked)}>
          Lock in my prediction
        </button>
      )}
    </fieldset>
  )
}
