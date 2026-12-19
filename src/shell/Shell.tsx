import { createElement, lazy, Suspense, useEffect, useRef, useState } from 'react'
import { UnitContext } from '../engine/UnitContext'
import { recordVisit } from '../engine/visits'
import { MODULES, PLANNED_TOPICS } from '../modules'
import Home from './Home'
import ModuleHome from './ModuleHome'
import { ErrorBoundary } from './ErrorBoundary'
import { Palette } from './Palette'
import { useTheme } from './theme'
import type { CSSProperties, RefObject } from 'react'
import type { ModuleMeta, PlannedTopic, UnitMeta } from './types'
import './shell.css'

const DesignLab = lazy(() => import('./DesignLab'))
const UNIT_PAGES = new Map(MODULES.flatMap((m) => m.units.flatMap((u) => (u.load ? [[`${m.id}/${u.id}`, lazy(u.load)] as const] : []))))
const MODULE_PAGES = new Map(MODULES.flatMap((m) => (m.pages ?? []).map((p) => [`${m.id}/${p.id}`, lazy(p.load)] as const)))

// Hash routes: #/ · #/lab/design · #/:module · #/:module/glossary[/:term] · #/:module/:page · #/:module/:unit
function useRoute() {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const on = () => setHash(location.hash)
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  return hash.replace(/^#\/?/, '').split('/').filter(Boolean)
}

export function Shell() {
  const [a, b, c] = useRoute()
  const mod = MODULES.find((m) => m.id === a)
  const unit = mod?.units.find((u) => u.id === b)

  const [theme] = useTheme()
  const [searching, setSearching] = useState(false)
  const [labMin, setLabMin] = useState(() => localStorage.getItem('labMin') === '1')
  const toggleLab = () => setLabMin((v) => { localStorage.setItem('labMin', v ? '0' : '1'); return !v })
  const trigger = useRef<HTMLButtonElement>(null)
  // Esc returns focus to the Search button; picking a result moves it to the new page instead.
  const closeSearch = (restore = true) => {
    setSearching(false)
    if (restore) trigger.current?.focus()
    else document.getElementById('main')?.focus({ preventScroll: true })
  }
  const unitReady = !!(mod && unit && UNIT_PAGES.has(`${mod.id}/${unit.id}`))

  const planned = !mod ? PLANNED_TOPICS.find((p) => p.id === a) : undefined
  const sub = mod && b && !unit ? (b === 'glossary' ? 'Glossary' : mod.pages?.find((p) => p.id === b)?.title) : undefined
  const label = unit?.title ?? (mod ? [sub, mod.title].filter(Boolean).join(' · ') : a === 'lab' ? 'Design lab' : planned?.title)

  const first = useRef(true)
  useEffect(() => {
    document.title = label ? `${label} · DevCore` : 'DevCore'
    if (!c) scrollTo(0, 0)
    // Move focus to the page on navigation so keyboard and screen-reader users start at the top, not the old link.
    if (first.current) first.current = false
    else if (!c) document.getElementById('main')?.focus({ preventScroll: true })
  }, [a, b, c, label])

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearching(true) }
    }
    addEventListener('keydown', on)
    return () => removeEventListener('keydown', on)
  }, [])

  useEffect(() => {
    if (mod && unit && unitReady) recordVisit(mod.id, unit.id)
  }, [mod, unit, unitReady])

  // A module brings only an accent, a motif and a default canvas; everything else is the shared chassis.
  const t = mod?.theme
  const accent = t && (theme === 'dark'
    ? { '--acc': t.accent.dark, '--acc-bg': t.accent.darkBg, '--on-acc': '#03131D' }
    : { '--acc': t.accent.light, '--acc-bg': t.accent.lightBg, '--on-acc': '#FFFFFF' })

  let page
  if (!a) page = <Home />
  else if (a === 'lab' && b === 'design') page = <DesignLab />
  else if (mod && !b) page = <ModuleHome mod={mod} />
  else if (mod && b === 'glossary') page = <Glossary mod={mod} focus={c} />
  else if (mod && MODULE_PAGES.has(`${mod.id}/${b}`)) page = createElement(MODULE_PAGES.get(`${mod.id}/${b}`)!, { key: b })
  else if (mod && unit && unitReady) page = <UnitContext value={{ mod, unit }}>{createElement(UNIT_PAGES.get(`${mod.id}/${unit.id}`)!, { key: unit.id })}</UnitContext>
  else if (mod && unit) page = <Planned mod={mod} unit={unit} />
  else if (!mod && a && PLANNED_TOPICS.some((p) => p.id === a)) page = <PlannedTopicPage topic={PLANNED_TOPICS.find((p) => p.id === a)!} />
  else page = <NotFound onSearch={() => setSearching(true)} />

  return (
    <div className="app" data-module={mod?.id} data-canvas={unit?.canvas ?? t?.canvas} data-lab={labMin ? 'min' : undefined} style={accent as CSSProperties | undefined}>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus() }}>
        Skip to content
      </a>
      <Topbar mod={mod} unit={unit} b={b} lab={{ min: labMin, toggle: toggleLab }} onSearch={() => setSearching(true)} trigger={trigger} />
      {searching && <Palette onClose={closeSearch} />}
      <main id="main" tabIndex={-1} onClick={(e) => { if (labMin && (e.target as Element).closest('.bench-instrument')) toggleLab() }}>
        <ErrorBoundary key={`${a}/${b}`}>
          <Suspense fallback={<Loading />}>{page}</Suspense>
        </ErrorBoundary>
      </main>
    </div>
  )
}

// Shown only after a short wait, so fast loads don't flash text.
function Loading() {
  const [show, setShow] = useState(false)
  useEffect(() => { const t = setTimeout(() => setShow(true), 150); return () => clearTimeout(t) }, [])
  return show ? <p className="loading" role="status">Loading…</p> : null
}

function Planned({ mod, unit }: { mod: ModuleMeta; unit: UnitMeta }) {
  return (
    <div className="page">
      <p className="eyebrow">{mod.title} · {unit.part}</p>
      <h1>{unit.title}</h1>
      <p className="lead">{unit.situation}</p>
      <p>This unit is planned but not written yet. <a href={`#/${mod.id}`}>Back to {mod.title}</a></p>
    </div>
  )
}

function Glossary({ mod, focus }: { mod: ModuleMeta; focus?: string }) {
  const [q, setQ] = useState('')
  useEffect(() => {
    if (focus) document.getElementById(`term-${focus}`)?.scrollIntoView({ block: 'center' })
  }, [focus])
  const entries = Object.entries(mod.glossary)
    .filter(([, e]) => `${e.term} ${e.short}`.toLowerCase().includes(q.toLowerCase()))
    .sort(([, x], [, y]) => x.term.localeCompare(y.term))
  return (
    <div className="page">
      <h1>{mod.title} glossary</h1>
      <label className="search">
        <span className="sr-only">Filter terms</span>
        <input type="search" placeholder="Filter terms…" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      <p className="sr-only" role="status">{entries.length} terms</p>
      {q && <p className="mono-line">{entries.length} of {Object.keys(mod.glossary).length} terms</p>}
      {entries.length === 0 && <p>No terms match “{q}”. <button type="button" className="clay-btn small" onClick={() => setQ('')}>Clear filter</button></p>}
      <dl className="glossary">
        {entries.map(([id, e]) => (
          <div key={id} id={`term-${id}`} className="gl-entry" data-focus={focus === id || undefined}>
            <dt>{e.term}</dt>
            <dd>
              <p><b>{e.short}</b> {e.explain}</p>
              <p><i>Why it exists:</i> {e.why}</p>
              {e.notToConfuse && <p><i>Don't confuse:</i> {e.notToConfuse}</p>}
              {e.unit && <p><a href={`#/${mod.id}/${e.unit}`}>Learn it in depth →</a></p>}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

function NotFound({ onSearch }: { onSearch: () => void }) {
  return (
    <div className="page">
      <h1>Not found</h1>
      <p className="lead">Nothing lives at this address.</p>
      <p>
        <button type="button" className="clay-btn primary" onClick={onSearch}>Search units and terms</button>{' '}
        <a href="#/">Go home</a>
        {MODULES.map((m) => <span key={m.id}> · <a href={`#/${m.id}`}>{m.title}</a></span>)}
      </p>
    </div>
  )
}

function ThemeToggle() {
  const [theme, toggle] = useTheme()
  const to = theme === 'dark' ? 'light' : 'dark'
  return (
    <button type="button" className="clay-btn small theme-toggle" onClick={toggle} aria-label={`Switch to ${to} theme`}>
      <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {theme === 'dark'
          ? <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>
          : <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />}
      </svg>
    </button>
  )
}

const Mark = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><rect x="2.5" y="2.5" width="15" height="15" rx="3" /><path d="M6 13l3-6 2 4 1.5-2L14 13" /></svg>
)

function Topbar({ mod, unit, b, lab, onSearch, trigger }: { mod?: ModuleMeta; unit?: UnitMeta; b?: string; lab: { min: boolean; toggle: () => void }; onSearch: () => void; trigger: RefObject<HTMLButtonElement | null> }) {
  const tabs = mod && [
    { id: '', title: 'Overview' },
    { id: 'glossary', title: 'Glossary' },
    ...(mod.pages ?? []).map((p) => ({ id: p.id, title: p.title })),
  ]
  const onUnit = !!unit && !tabs?.some((t) => t.id === b)
  return (
    <header className="topbar">
      <a className="brand" href="#/"><Mark />DevCore</a>
      {!mod && <nav aria-label="Primary"><a href="#/" aria-current={location.hash.replace(/^#\/?/, '') ? undefined : 'page'}>Landscape</a></nav>}
      {mod && (
        <>
          <span className="crumb-sep" aria-hidden="true">/</span>
          {onUnit ? (
            <nav aria-label="Breadcrumb" className="crumbs">
              <a href={`#/${mod.id}`}><span className="sq" />{mod.title}</a>
              <span aria-hidden="true">/</span>
              <span>{unit.part}</span>
              <span aria-hidden="true">/</span>
              <span aria-current="page" className="crumb-cur">{unit.title}</span>
            </nav>
          ) : (
            <>
              <a className="crumb-mod" href={`#/${mod.id}`}><span className="sq" />{mod.title}</a>
              <nav aria-label="Module" className="tabs">
                {tabs!.map((t) => (
                  <a key={t.id} href={`#/${mod.id}${t.id ? `/${t.id}` : ''}`} aria-current={(b ?? '') === t.id ? 'page' : undefined}>{t.title}</a>
                ))}
              </nav>
            </>
          )}
        </>
      )}
      {onUnit && (
        <button type="button" className="clay-btn small lab-toggle" aria-pressed={lab.min} onClick={lab.toggle}>
          {lab.min ? 'Show lab' : 'Hide lab'}
        </button>
      )}
      <button ref={trigger} type="button" className="search-btn" onClick={onSearch} aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K" aria-label="Search">
        <svg className="icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><circle cx="7" cy="7" r="4.5" /><path d="M10.5 10.5L14 14" /></svg>
        <span>Search</span>
        <kbd>{/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K'}</kbd>
      </button>
      <ThemeToggle />
    </header>
  )
}

function PlannedTopicPage({ topic }: { topic: PlannedTopic }) {
  const needs = topic.needs.map((id) => MODULES.find((m) => m.id === id)?.title ?? PLANNED_TOPICS.find((p) => p.id === id)?.title ?? id)
  return (
    <div className="page">
      <p className="mono-line">{topic.track.toUpperCase()} · PLANNED · {topic.motif.toUpperCase()}</p>
      <h1 className="display">{topic.title}</h1>
      <p className="lead">This topic is planned but not written yet.{needs.length > 0 && ` It builds on ${needs.join(' and ')}.`}</p>
      <p><a href="#/">Back to the landscape</a></p>
    </div>
  )
}
