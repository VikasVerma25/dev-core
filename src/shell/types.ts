import type { ComponentType } from 'react'

export interface GlossaryEntry {
  term: string
  short: string // one line, no undefined jargon
  explain: string // 2–4 plain sentences
  why: string // the problem this concept exists to solve
  notToConfuse?: string
  unit?: string // unit id that teaches it in depth
  sources: string[] // ids from the module's sources.yaml
}

export type Ladder = Record<'L1' | 'L2' | 'L3' | 'L4', string>

export type CanvasMode = 'lab' | 'trace' | 'notebook' | 'terminal' | 'map'
export interface ModuleTheme {
  accent: { dark: string; darkBg: string; light: string; lightBg: string } // the --acc / --acc-bg pair per theme
  motif: string // "The Lab"
  canvas: CanvasMode // default canvas for this module's instruments
}

export interface UnitMeta {
  id: string
  title: string
  situation: string // the problem the unit opens with
  part: string
  prereqs: string[]
  status: 'planned' | 'draft' | 'reviewed'
  ladder?: Ladder // required once status is not 'planned'
  sources?: string[]
  canvas?: CanvasMode // overrides the module default; metadata only
  load?: () => Promise<{ default: ComponentType }>
}

export interface ModuleMeta {
  id: string
  title: string
  track: string
  tagline: string
  parts: string[]
  units: UnitMeta[]
  glossary: Record<string, GlossaryEntry>
  Map?: ComponentType<{ units: UnitMeta[] }>
  Hero?: ComponentType // decorative art in the overview header, part of the module's theme
  theme?: ModuleTheme
  pages?: { id: string; title: string; count?: number; load: () => Promise<{ default: ComponentType }> }[] // module-level pages (drill, field guide)
}

export interface PlannedTopic {
  id: string
  title: string
  track: string
  motif: string
  accent: string // dark-theme accent
  needs: string[] // ids of topics this one builds on (live or planned)
  links?: string[] // softer "links to" relation (drawn like a dependency)
}
