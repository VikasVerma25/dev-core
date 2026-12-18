import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { simulate } from './model'

const rec = (n: string) => readFileSync(new URL(`../../recorded/restarts/${n}.txt`, import.meta.url), 'utf8')
const CRASH = { exitCode: 1, runs: 0.2 } // the recorded worker dies about 0.2 s after each start

describe('restart model matches recorded runs (Docker 29.10.2)', () => {
  it('always: backoff gaps double from 100 ms', () => {
    const gaps = [...rec('03-loop-events').matchAll(/\(([\d.]+) s after the previous die\)/g)].map((m) => Number(m[1]))
    const delays = simulate('always', CRASH, 30).events.filter((e) => e.delay).map((e) => e.delay!)
    expect(delays.length).toBe(gaps.length)
    delays.forEach((d, i) => expect(Math.abs(d - gaps[i])).toBeLessThanOrEqual(0.15))
  })
  it('always: 30 s into the loop', () => {
    const out = simulate('always', CRASH, 30)
    const r = rec('02-loop-status')
    expect(out.restartCount).toBe(Number(/RestartCount=(\d+)/.exec(r)![1]))
    expect(r).toContain(out.status) // "Restarting (1)"
  })
  it('on-failure:3 gives up; on-failure leaves a clean exit alone', () => {
    const r = rec('06-on-failure')
    const a = simulate('on-failure:3', CRASH), b = simulate('on-failure', { exitCode: 0, runs: 0.2 })
    expect(r).toContain(`/w2 RestartCount=${a.restartCount} ExitCode=1`)
    expect(r).toContain(`/w3 RestartCount=${b.restartCount} ExitCode=0`)
    expect(r).toMatch(new RegExp(`w2 +${a.status.replace(/[()]/g, '\\$&')}`))
    expect(r).toMatch(new RegExp(`w3 +${b.status.replace(/[()]/g, '\\$&')}`))
  })
  it('no policy: stays exited', () => {
    expect(simulate('no', CRASH).status).toBe('Exited (1)')
    expect(rec('01-exit-codes')).toContain('x1        Exited (1)')
  })
  it('a run of 10 s or more resets the delay', () => {
    const d = simulate('always', { exitCode: 1, runs: 12 }, 60).events.filter((e) => e.delay).map((e) => e.delay)
    expect(new Set(d)).toEqual(new Set([0.1]))
  })
})
