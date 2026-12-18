import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { resolve, type World } from './model'

const rec = (n: string) => readFileSync(new URL(`../../recorded/dns/${n}.txt`, import.meta.url), 'utf8')
// The output line after the request line for `host` (`occurrence` picks repeated requests).
const answer = (text: string, host: string, occurrence = 0) => {
  const lines = text.split('\n')
  const idx = lines.flatMap((l, i) => (l.startsWith('$') && l.includes(`//${host}`) ? [i] : []))
  return lines[idx[occurrence] + 1]
}
const IP = /^\d+\.\d+\.\d+\.\d+:/

const CASES: [string, string, number, World][] = [
  ['01-default-bridge', 'db:8000', 0, { dbNets: ['bridge'], dbRunning: true, clientNet: 'bridge', address: 'name' }],
  ['01-default-bridge', 'IP', 0, { dbNets: ['bridge'], dbRunning: true, clientNet: 'bridge', address: 'ip' }],
  ['02-user-network', 'db:8000', 0, { dbNets: ['devcore-net'], dbRunning: true, clientNet: 'devcore-net', address: 'name' }],
  ['02-user-network', 'postgres:8000', 0, { dbNets: ['devcore-net'], dbRunning: true, clientNet: 'devcore-net', address: 'alias' }],
  ['04-isolation', 'db:8000', 0, { dbNets: ['devcore-net'], dbRunning: true, clientNet: 'devcore-other', address: 'name' }],
  ['04-isolation', 'IP', 0, { dbNets: ['devcore-net'], dbRunning: true, clientNet: 'devcore-other', address: 'ip' }],
  ['04-isolation', 'db:8000', 1, { dbNets: ['devcore-net', 'devcore-other'], dbRunning: true, clientNet: 'devcore-other', address: 'name' }],
]

describe('DNS model matches recorded requests (Docker 29.10.2)', () => {
  for (const [file, host, n, world] of CASES) {
    it(`${file}: ${host} #${n}`, () => {
      const text = rec(file)
      const out = host === 'IP'
        ? text.split('\n')[text.split('\n').findIndex((l) => l.startsWith('$') && IP.test(l.split('//')[1] ?? '')) + 1]
        : answer(text, host, n)
      const r = resolve(world)
      expect(out.includes('"status":"ok"')).toBe(r.ok)
      if (!r.ok) expect(out).toContain(r.error!)
    })
  }
  it('names survive an IP change', () => {
    const t = rec('03-ip-changes')
    const ips = t.match(/^172\.\d+\.\d+\.\d+$/gm)!
    expect(ips[0]).not.toBe(ips[1])
    expect(t).toContain('"status":"ok"')
  })
  it('a missing name is a DNS error', () => {
    expect(rec('05-name-missing')).toContain('Name or service not known')
  })
})
