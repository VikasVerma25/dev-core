import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { classify, hops, SCENARIOS } from './model'

describe('call chain model matches recorded runs (Docker 29.10.2)', () => {
  for (const s of SCENARIOS) {
    it(s.id, () => {
      const rec = readFileSync(new URL(`../../recorded/run-trace/${s.recording}.txt`, import.meta.url), 'utf8')
      expect(Number(/exit code: (\d+)/.exec(rec)![1])).toBe(s.exitCode)
      expect(classify(rec.split('\n').slice(1).join('\n'))).toBe(s.stage) // skip the command line itself
      expect(hops(s).at(-1)).toBe(s.stage)
    })
  }
  it('classifies the errors recorded in the orientation unit', () => {
    const a0 = (n: string) => readFileSync(new URL(`../../recorded/orientation/${n}.txt`, import.meta.url), 'utf8')
    expect(classify(a0('11-port-conflict'))).toBe('daemon')
    expect(classify(a0('12-no-daemon'))).toBe('cli')
  })
  it('a pull happens only when the image is missing', () => {
    expect(hops(SCENARIOS.find((s) => s.id === 'image')!)).toEqual(['cli', 'daemon', 'registry'])
    expect(hops(SCENARIOS.find((s) => s.id === 'notfound')!)).toEqual(['cli', 'daemon', 'runtime'])
  })
})
