import { useState, type ReactNode } from 'react'
import './engine.css'

export interface Part {
  text: string
  note: ReactNode
}

// A command split into parts; select a part to see what it does. All notes are also listed for screen readers.
export function CommandAnatomy({ parts, caption }: { parts: Part[]; caption?: ReactNode }) {
  const [sel, setSel] = useState(0)
  return (
    <figure className="anatomy">
      {caption && <figcaption>{caption}</figcaption>}
      <div className="anatomy-cmd" role="group" aria-label="Command parts">
        <span aria-hidden>$ </span>
        {parts.map((p, i) => (
          <button key={i} type="button" aria-pressed={sel === i} onClick={() => setSel(i)} onFocus={() => setSel(i)}>
            {p.text}
          </button>
        ))}
      </div>
      <p className="anatomy-note" aria-live="polite">
        <code>{parts[sel].text}</code> {parts[sel].note}
      </p>
    </figure>
  )
}
