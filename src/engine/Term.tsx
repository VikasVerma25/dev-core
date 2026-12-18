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
        <b>{entry.term}:</b> {entry.short} {entry.explain}
        {entry.notToConfuse && <em className="term-nc"> Don't confuse: {entry.notToConfuse}</em>}
        <a className="term-more" href={href}>Glossary</a>
      </span>
    </span>
  )
}
