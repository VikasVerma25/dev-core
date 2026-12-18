import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DRILL } from './drill'
import { docker } from './module'

// The drill must not drift from (or add to) what the units teach: each item's text must still be in its unit.
const norm = (s: string) =>
  s.replace(/\{'\s*'\}/g, ' ').replace(/\{'(\{\{[^']*\}\})'\}/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/\\'/g, "'").replace(/<[^>]+>/g, '').replace(/\s+/g, ' ')
const source = (unit: string) => {
  const load = String(docker.units.find((u) => u.id === unit)?.load)
  const file = /units\/(\w+)/.exec(load)![1]
  const raw = readFileSync(new URL(`./units/${file}.tsx`, import.meta.url), 'utf8')
  return norm(raw) + '\n' + raw.replace(/\\'/g, "'").replace(/\s+/g, ' ') // interview text (tags stripped) and check props
}

describe('interview drill', () => {
  it('every item is still in its unit', () => {
    for (const d of DRILL) {
      const s = source(d.unit)
      expect(s, `${d.unit}: ${d.q}`).toContain(d.q)
      expect(s, `${d.unit} answer`).toContain(d.a.split('. ')[0].slice(0, 40))
      for (const f of d.followUps) expect(s, f.q).toContain(f.q)
    }
  })
  it('covers every written unit and every level', () => {
    const written = docker.units.filter((u) => u.status !== 'planned').map((u) => u.id)
    expect(new Set(DRILL.map((d) => d.unit))).toEqual(new Set(written))
    expect(new Set(DRILL.map((d) => d.rung))).toEqual(new Set([1, 2, 3, 4]))
  })
})
