import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { stop, type StopConfig } from './model'

// Every case is checked against a real recording (Docker 29.10.2, default 10 s timeout).
const CASES: [string, Omit<StopConfig, 'timeout'>][] = [
  ['01-exec-nohandler', { form: 'exec', base: 'debian', handler: false, init: false }],
  ['02-exec-nohandler-init', { form: 'exec', base: 'debian', handler: false, init: true }],
  ['03-exec-handler', { form: 'exec', base: 'debian', handler: true, init: false }],
  ['04-shell-debian-handler', { form: 'shell', base: 'debian', handler: true, init: false }],
  ['05-shell-alpine-handler', { form: 'shell', base: 'alpine', handler: true, init: false }],
  ['06-exec-handler-init', { form: 'exec', base: 'debian', handler: true, init: true }],
  ['07-shell-debian-handler-init', { form: 'shell', base: 'debian', handler: true, init: true }],
]

describe('stop model matches recorded runs', () => {
  for (const [name, cfg] of CASES) {
    it(name, () => {
      const rec = readFileSync(new URL(`../../recorded/pid1/${name}.txt`, import.meta.url), 'utf8')
      const exit = Number(/exit code: (\d+)/.exec(rec)![1])
      const took = Number(/took (\d+) s/.exec(rec)![1])
      const out = stop({ ...cfg, timeout: 10 })
      expect(out.exitCode).toBe(exit)
      expect(Math.abs(out.seconds - took)).toBeLessThanOrEqual(1)
      expect(out.graceful).toBe(rec.split('logs:')[1].includes('SIGTERM received')) // the script source also contains the phrase
      expect(rec).toContain(`PID 1 inside the container: ${out.tree[0] === 'docker-init' ? '/sbin/docker-init' : out.tree[0].split(' ')[0]}`)
    })
  }
})
