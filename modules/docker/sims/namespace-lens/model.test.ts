import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { view, type Shared } from './model'

const rec = (name: string) => readFileSync(new URL(`../../recorded/process/${name}.txt`, import.meta.url), 'utf8')
const parse = (text: string) => ({
  hostProcs: /dockerd/.test(text.split('hostname:')[0]),
  hostname: /hostname: (\S+)/.exec(text)![1],
  interfaces: /network interfaces: (.*)/.exec(text)![1].trim(),
  ns: Object.fromEntries([...text.matchAll(/(pid|net|uts):\[(\d+)\]/g)].map((m) => [m[1], m[2]])),
})

// Docker 29.10.2: one recording per namespace shared with the host, plus the default.
const CASES: [string, Shared][] = [
  ['08-ns-default', { pid: false, net: false, uts: false }],
  ['09-ns-pid-host', { pid: true, net: false, uts: false }],
  ['10-ns-net-host', { pid: false, net: true, uts: false }],
  ['11-ns-uts-host', { pid: false, net: false, uts: true }],
]

describe('namespace model matches recorded runs', () => {
  const host = parse(rec('12-host-reference'))
  for (const [name, shared] of CASES) {
    it(name, () => {
      const got = parse(rec(name))
      const v = view(shared)
      expect(got.hostProcs).toBe(v.processes === 'host')
      expect(got.hostname === host.hostname).toBe(v.hostname === 'host')
      expect(got.interfaces === host.interfaces).toBe(v.interfaces === 'host')
      for (const n of ['pid', 'net', 'uts'] as const) expect(got.ns[n] === host.ns[n]).toBe(v.namespace[n] === 'host')
    })
  }
})
