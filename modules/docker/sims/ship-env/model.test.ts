import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { MACHINES, run } from './model'

const rec = (n: string) => readFileSync(new URL(`../../recorded/why/${n}.txt`, import.meta.url), 'utf8')

describe('shipping Tally matches recordings (Docker 29.10.2)', () => {
  it('README route: 3.12 installs, 3.7 cannot find flask 3.0.3', () => {
    const t = rec('01-two-laptops')
    const [py312, py37] = t.split('# laptop with Python 3.7')
    expect(py312).toContain('Python 3.12.16')
    expect(py312).toContain('(exit 0)')
    expect(py37).toContain('Python 3.7.17')
    expect(py37).toContain('No matching distribution found for flask==3.0.3')
    expect(py37).toContain('(exit 1)')
    expect(run('instructions', 'alice').installs).toBe(true)
    expect(run('instructions', 'bob').installs).toBe(false)
    expect(MACHINES.bob.python).toBe('3.7')
  })
  it('image route: every run has the same Python and packages', () => {
    const runs = rec('02-same-image').split(/# run \d/).slice(1)
    expect(runs).toHaveLength(2)
    for (const r of runs) {
      expect(r).toContain('Python 3.12.16')
      expect(r).toMatch(/Flask +3\.0\.3/)
      expect(r).toMatch(/requests +2\.32\.3/)
    }
    for (const m of ['alice', 'bob', 'ci'] as const) expect(run('image', m)).toEqual({ python: '3.12', installs: true, evidence: 'recorded' })
  })
  it('a container is a small, fast process', () => {
    const t = rec('03-cost')
    const secs = [...t.matchAll(/real\s+0m ([\d.]+)s/g)].map((m) => Number(m[1]))
    expect(secs).toHaveLength(3)
    for (const s of secs) expect(s).toBeLessThan(1)
    expect(t).toContain('340KiB / 32MiB')
  })
})
