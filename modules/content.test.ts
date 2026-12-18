import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import { MODULES } from '../src/modules'

// Content lint: every reference must resolve, every written unit must cover the whole ladder.
for (const mod of MODULES) {
  const sources = parse(readFileSync(new URL(`./${mod.id}/research/sources.yaml`, import.meta.url), 'utf8')) as { id: string; url: string }[]
  const sourceIds = new Set(sources.map((s) => s.id))
  const unitIds = new Set(mod.units.map((u) => u.id))

  describe(`${mod.id} content`, () => {
    it('source ids are unique and have urls', () => {
      expect(sourceIds.size).toBe(sources.length)
      for (const s of sources) expect(s.url, s.id).toBeTruthy()
    })

    it('units: unique ids, known prereqs, parts exist', () => {
      expect(unitIds.size).toBe(mod.units.length)
      for (const p of mod.pages ?? []) expect(unitIds.has(p.id) || p.id === 'glossary', `page ${p.id} shadows a unit`).toBe(false)
      for (const u of mod.units) {
        expect(mod.parts, u.id).toContain(u.part)
        for (const p of u.prereqs) expect(unitIds.has(p), `${u.id} → ${p}`).toBe(true)
      }
    })

    it('written units cover L1–L4, cite known sources and are loadable', () => {
      for (const u of mod.units.filter((x) => x.status !== 'planned')) {
        expect(Object.keys(u.ladder ?? {}).sort(), u.id).toEqual(['L1', 'L2', 'L3', 'L4'])
        expect(u.sources?.length, u.id).toBeGreaterThan(0)
        for (const s of u.sources ?? []) expect(sourceIds.has(s), `${u.id} cites ${s}`).toBe(true)
        expect(u.load, u.id).toBeTypeOf('function')
      }
    })

    it('glossary entries cite known sources and point at real units', () => {
      for (const [id, e] of Object.entries(mod.glossary)) {
        expect(e.sources.length, id).toBeGreaterThan(0)
        for (const s of e.sources) expect(sourceIds.has(s), `${id} cites ${s}`).toBe(true)
        if (e.unit) expect(unitIds.has(e.unit), `${id} → ${e.unit}`).toBe(true)
      }
    })
  })
}
