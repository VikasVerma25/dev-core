import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { write, type Mount } from './model'

const rec = (n: string) => readFileSync(new URL(`../../recorded/permissions/${n}.txt`, import.meta.url), 'utf8')
// The output block after the docker run line containing `needle`, up to its "(exit N)".
const block = (t: string, needle: string) => t.split('\n$ ').find((b) => b.includes(needle))!.split('(exit')[0]

const base: Mount = { kind: 'bind', ownerUid: 0, mode: '755', user: 1000, readOnly: false }
const CASES: [string, string, Partial<Mount>][] = [
  ['01-denied', 'touch /data/report.csv', {}],
  ['03-fixes', 'devcore-worker sh -c', { ownerUid: 1000 }],
  ['03-fixes', '--user 0:0', { user: 0 }],
  ['05-volume-ownership', 'devcore-perm', { kind: 'volume' }],
  ['06-read-only', ':ro', { user: 0, readOnly: true }],
]

describe('mount permission model matches recordings (Docker 29.10.2)', () => {
  for (const [file, needle, over] of CASES) {
    it(`${file}: ${needle}`, () => {
      const out = block(rec(file), needle)
      const r = write({ ...base, ...over })
      if (r.ok) expect(out).not.toMatch(/denied|Read-only/)
      else expect(out).toContain(r.error!)
    })
  }
  it('the kernel sees numbers: uid 0 inside is uid 0 on the host', () => {
    expect(rec('04-root-files')).toMatch(/-rw-r--r-- 0 0 made-by-root\.txt/)
    expect(rec('02-numbers')).toMatch(/ 0 {8}0 /)
  })
})
