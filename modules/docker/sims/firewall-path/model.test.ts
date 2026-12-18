import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { check, type Publish, type Rule } from './model'

const rec = (n: string) => readFileSync(new URL(`../../recorded/firewall/${n}.txt`, import.meta.url), 'utf8')
// Outputs of the remote requests in a recording, in order.
const remote = (t: string) => {
  const l = t.split('\n')
  return l.flatMap((x, i) => (x.startsWith('$ # from another machine') ? [l[i + 1]] : []))
}

const CASES: [string, number, Publish, Rule][] = [
  ['01-published', 0, 'all', 'none'],
  ['02-input-rule', 0, 'all', 'input'],
  ['03-docker-user', 0, 'all', 'user-port'],
  ['03-docker-user', 1, 'all', 'user-orig'],
  ['04-loopback', 0, 'loopback', 'none'],
  ['05-private-network', 0, 'none', 'none'],
]

describe('firewall model matches recorded requests (Docker 29.10.2, iptables nf_tables)', () => {
  for (const [file, n, publish, rule] of CASES) {
    it(`${file} #${n}`, () => {
      const out = remote(rec(file))[n]
      const r = check(publish, rule, 'remote')
      expect(out.includes('"status":"ok"')).toBe(r.ok)
      if (!r.ok) expect(out).toContain(r.error!)
    })
  }
  it('on the host and on a shared network it works', () => {
    expect(rec('04-loopback').split('host itself')[1]).toContain('"status":"ok"')
    expect(check('none', 'none', 'same-network').ok).toBe(true)
    expect(rec('05-private-network').split("API's view")[1]).toContain('"status":"ok"')
  })
})
