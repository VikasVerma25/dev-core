import { useId, useState, type ReactNode } from 'react'
import type { GlossaryEntry } from '../shell/types'
import './engine.css'

// Inline term: tap/click to open its plain-language explanation in place.
export function Term({ entry, href, children }: { entry: GlossaryEntry; href: string; children?: ReactNode }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <span className="term">
      <button type="button" className="term-word" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        {children ?? entry.term}
      </button>
      <span id={id} role="note" className="term-def" hidden={!open}>
        <span className="term-head">
          <b>{entry.term}</b>
          <span className="term-label">glossary</span>
          <a className="term-more" href={href} aria-label={`Open glossary entry: ${entry.term}`}>Open entry</a>
        </span>
        <span className="term-short">{entry.short}</span>
        <span className="term-expl">{entry.explain}</span>
        {entry.notToConfuse && <em className="term-nc"> Don't confuse: {entry.notToConfuse}</em>}
      </span>
    </span>
  )
}
