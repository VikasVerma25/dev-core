import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { fate } from './model'

const rec = (n: string) => readFileSync(new URL(`../../recorded/storage/${n}.txt`, import.meta.url), 'utf8')

describe('data survival model matches recordings (Docker 29.10.2)', () => {
  it('writable layer: kept over restart, gone after rm', () => {
    const t = rec('01-writable-layer')
    expect(t.split('docker exec s1 cat /data.txt')[1]).toMatch(/^\norder-42/)
    expect(fate('layer', 'restart').kept).toBe(true)
    expect(t).toContain("can't open '/data.txt'")
    expect(fate('layer', 'rm').kept).toBe(false)
    expect(fate('layer', 'new-container').kept).toBe(false)
  })
  it('named volume: kept after the container is gone', () => {
    const t = rec('02-named-volume')
    expect(t.split('cat /data/orders.txt')[1]).toMatch(/^\norder-42/)
    expect(t).toContain('/var/lib/docker/volumes/devcore-data/_data')
    expect(fate('named', 'rm-v').kept).toBe(true)
  })
  it('anonymous volume: left behind by rm, removed by rm -v', () => {
    const t = rec('03-anonymous')
    const [, before, after] = /before: (\d+), after docker rm: (\d+)/.exec(t)!
    expect(Number(after) - Number(before)).toBe(1)
    expect(fate('anonymous', 'rm').kept).toBe(true)
    expect(/after docker rm -v: (\d+)/.exec(t)![1]).toBe(after)
    expect(fate('anonymous', 'rm-v').kept).toBe(false)
  })
  it('tmpfs: empty after a restart', () => {
    const t = rec('05-tmpfs').split('docker start s4')[1]
    expect(t).not.toMatch(/^x$/m)
    expect(fate('tmpfs', 'restart').kept).toBe(false)
  })
  it('an empty volume is filled from the image; a bind mount hides it', () => {
    const t = rec('04-populate-vs-hide')
    expect(t.split('-v devcore-seed:/seed devcore-volimg ls /seed')[1]).toMatch(/^\ndefaults\.txt/)
    expect(t.split('-v /work/bind:/seed devcore-volimg ls /seed')[1]).toMatch(/^\n\(nothing listed/)
  })
})
