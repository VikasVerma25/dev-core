import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { buildStep, runImage } from './model'

const rec = (n: string) => readFileSync(new URL(`../../recorded/multi-arch/${n}.txt`, import.meta.url), 'utf8')
const host = 'amd64' as const

describe('platform model matches recordings (Docker 29.10.2, x86_64, no emulation)', () => {
  it('a multi-platform image runs the host variant', () => {
    expect(rec('01-platforms')).toMatch(/alpine:3\.21 uname -m\nx86_64\n\(exit 0\)/)
    expect(rec('04-multi-platform')).toMatch(/hello from tally\n\(exit 0\)/)
    expect(runImage({ host, imageHas: ['amd64', 'arm64'], requested: null, emulation: false }).ok).toBe(true)
  })
  it('--platform arm64 without emulation: exec format error, exit 255', () => {
    expect(rec('02-exec-format')).toMatch(/exec format error\n\(exit 255\)/)
    expect(runImage({ host, imageHas: ['amd64', 'arm64'], requested: 'arm64', emulation: false }).output).toContain('exec format error')
  })
  it('an arm64-only image warns, then fails', () => {
    const t = rec('03-cross-build').split('docker run --rm devcore-arm-copy')[1]
    const o = runImage({ host, imageHas: ['arm64'], requested: null, emulation: false })
    expect(t).toContain("WARNING: The requested image's platform (linux/arm64) does not match the detected host platform")
    expect(o.output).toContain('does not match the detected host platform')
    expect(t).toContain('exec /bin/cat: exec format error')
    expect(o.output).toContain('exec /bin/cat: exec format error')
  })
  it('cross-building: RUN fails, COPY works', () => {
    const t = rec('03-cross-build')
    expect(t).toContain('exec /bin/sh: exec format error')
    expect(buildStep('arm64', host, false, 'RUN')).toBe(false)
    expect(t).toMatch(/devcore-arm-copy\nlinux\/arm64/)
    expect(buildStep('arm64', host, false, 'COPY')).toBe(true)
  })
})
