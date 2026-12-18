import type { Store } from '../engine/progress'
import type { Rung } from '../engine/RungRail'
import type { ModuleMeta, UnitMeta } from './types'

export const RUNGS: Rung[] = [1, 2, 3, 4]
export const readyUnits = (m: ModuleMeta) => m.units.filter((u) => u.status !== 'planned')
export const provedRungs = (p: Store, m: ModuleMeta, u: UnitMeta): Rung[] => (p[`${m.id}/${u.id}`] ?? []).filter((r) => RUNGS.includes(r))
export const nextRung = (p: Store, m: ModuleMeta, u: UnitMeta): Rung | null => RUNGS.find((r) => !provedRungs(p, m, u).includes(r)) ?? null
export const levelsProved = (p: Store, m: ModuleMeta, units: UnitMeta[] = readyUnits(m)) => units.reduce((n, u) => n + provedRungs(p, m, u).length, 0)
export const pad = (n: number) => String(n).padStart(2, '0')
export const partNo = (m: ModuleMeta, part: string) => pad(m.parts.indexOf(part) + 1)
export const RUNG_NAMES: Record<Rung, string> = { 1: 'Basics', 2: 'Practitioner', 3: 'Production', 4: 'Senior' }

// Parts holding this part's units' prerequisites, other than itself: "NEEDS 01 · 03", or START.
export function partNeeds(m: ModuleMeta, part: string): string {
  const need = new Set<number>()
  for (const u of m.units.filter((x) => x.part === part))
    for (const id of u.prereqs) {
      const p = m.units.find((x) => x.id === id)?.part
      if (p && p !== part) need.add(m.parts.indexOf(p) + 1)
    }
  return need.size ? `NEEDS ${[...need].sort((a, b) => a - b).map(pad).join(' · ')}` : 'START'
}

// Where "Resume" points: the last unit opened, else the first unit with an unproved level.
export function resumeTarget(mods: ModuleMeta[], p: Store, visit: { module: string; unit: string; at: number } | null) {
  const m = visit && mods.find((x) => x.id === visit.module)
  const u = m && m.units.find((x) => x.id === visit!.unit && x.status !== 'planned')
  if (m && u) return { mod: m, unit: u, rung: nextRung(p, m, u), at: visit!.at }
  for (const mod of mods) {
    const first = readyUnits(mod).find((x) => nextRung(p, mod, x))
    if (first) return { mod, unit: first, rung: nextRung(p, mod, first), at: undefined }
  }
  return null
}

export function relTime(at: number): string {
  const s = Math.max(0, (Date.now() - at) / 1000)
  const f = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
  if (s < 3600) return f.format(-Math.max(1, Math.round(s / 60)), 'minute')
  if (s < 86400) return f.format(-Math.round(s / 3600), 'hour')
  return f.format(-Math.round(s / 86400), 'day')
}
