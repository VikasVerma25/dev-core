import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useLastVisit } from '../engine/visits'
import { MODULES } from '../modules'
import './palette.css'

interface Item { key: string; kind: 'Unit' | 'Term' | 'Page'; title: string; hint: string; href: string; haystack: string }

// Everything searchable, built once from the module registry.
const ITEMS: Item[] = MODULES.flatMap((m) => [
  { key: `${m.id}/`, kind: 'Page' as const, title: `${m.title} overview`, hint: m.tagline, href: `#/${m.id}`, haystack: `${m.title} overview` },
  { key: `${m.id}/glossary`, kind: 'Page' as const, title: `${m.title} glossary`, hint: 'Every term, what it is and why it exists', href: `#/${m.id}/glossary`, haystack: `${m.title} glossary` },
  ...(m.pages ?? []).map((p) => ({ key: `${m.id}/${p.id}`, kind: 'Page' as const, title: `${m.title} ${p.title}`, hint: '', href: `#/${m.id}/${p.id}`, haystack: `${m.title} ${p.title}` })),
  ...m.units.map((u) => ({ key: `${m.id}/${u.id}`, kind: 'Unit' as const, title: u.title, hint: u.situation, href: `#/${m.id}/${u.id}`, haystack: `${u.title} ${u.situation}` })),
  ...Object.entries(m.glossary).map(([id, g]) => ({ key: `${m.id}/glossary/${id}`, kind: 'Term' as const, title: g.term, hint: g.short, href: `#/${m.id}/glossary/${id}`, haystack: `${g.term} ${g.short}` })),
])

// Mounted only while open, so it always starts empty with the input focused.
export function Palette({ onClose }: { onClose: (restoreFocus?: boolean) => void }) {
  const visit = useLastVisit()
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(0)
  const list = useId()
  const input = useRef<HTMLInputElement>(null)

  const results = useMemo(() => {
    const t = q.trim().toLowerCase()
    if (!t) {
      // Empty query: the unit you were last on first, then pages and units.
      const rest = ITEMS.filter((i) => i.kind !== 'Term')
      const last = visit && rest.find((i) => i.key === `${visit.module}/${visit.unit}`)
      return (last ? [{ ...last, hint: `Last visited · ${last.hint}` }, ...rest.filter((i) => i !== last)] : rest).slice(0, 30)
    }
    const score = (i: Item) => (i.title.toLowerCase().startsWith(t) ? 0 : i.title.toLowerCase().includes(t) ? 1 : 2)
    return ITEMS.filter((i) => i.haystack.toLowerCase().includes(t)).sort((a, b) => score(a) - score(b)).slice(0, 30)
  }, [q, visit])

  useEffect(() => { input.current?.focus() }, [])
  useEffect(() => { document.getElementById(`${list}-${sel}`)?.scrollIntoView({ block: 'nearest' }) }, [sel, list])

  const go = (i: Item | undefined) => { if (i) { location.hash = i.href.slice(1); onClose(false) } }
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); onClose(true) }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(results.length - 1, s + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(0, s - 1)) }
    else if (e.key === 'Enter') { e.preventDefault(); go(results[sel]) }
    else if (e.key === 'Tab') e.preventDefault() // the input is the only stop: keep focus inside the dialog
  }

  return (
    <div className="palette-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(true) }}>
      <div className="palette" role="dialog" aria-modal="true" aria-label="Search units, terms and pages" onKeyDown={onKey}>
        <input
          ref={input} type="text" role="combobox" aria-expanded={results.length > 0} aria-controls={list} aria-autocomplete="list"
          aria-activedescendant={results[sel] ? `${list}-${sel}` : undefined} placeholder="Jump to a unit, term or error…"
          value={q} onChange={(e) => { setQ(e.target.value); setSel(0) }}
        />
        <ul id={list} role="listbox" aria-label="Results">
          {results.map((r, i) => (
            <li key={r.key} id={`${list}-${i}`} role="option" aria-selected={i === sel} onMouseMove={() => setSel(i)} onClick={() => go(r)}>
              <span><b>{r.title}</b>{r.hint && <small>{r.hint}</small>}</span>
              <code>{r.kind.toUpperCase()}</code>
            </li>
          ))}
        </ul>
        <p className="sr-only" role="status">{results.length ? `${results.length} results` : ''}</p>
        {results.length === 0 && <p className="palette-empty" role="status">Nothing matches “{q}”.</p>}
        <p className="palette-foot" aria-hidden="true"><kbd>↑↓</kbd> move <kbd>Enter</kbd> open <kbd>Esc</kbd> close</p>
      </div>
    </div>
  )
}
