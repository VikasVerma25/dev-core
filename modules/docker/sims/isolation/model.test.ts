import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { can, decodeCaps, SETUPS } from './model'

const rec = (n: string) => readFileSync(new URL(`../../recorded/security/${n}.txt`, import.meta.url), 'utf8')
const capsAfter = (t: string, needle: string) => /CapEff:\s+([0-9a-f]+)/.exec(t.split(needle)[1])![1]

describe('isolation model matches recordings (Docker 29.10.2)', () => {
  const caps = rec('02-capabilities')
  it('recorded capability masks are the ones the model uses', () => {
    expect(capsAfter(caps, "docker run --rm alpine:3.21 sh -c")).toBe(SETUPS.default.capsHex)
    expect(capsAfter(caps, '--cap-drop ALL')).toBe(SETUPS.hardened.capsHex)
    expect(capsAfter(caps, '--privileged')).toBe(SETUPS.privileged.capsHex)
  })
  it('the default mask decodes to the 14 default capabilities', () => {
    expect(decodeCaps(SETUPS.default.capsHex).sort()).toEqual(
      ['AUDIT_WRITE', 'CHOWN', 'DAC_OVERRIDE', 'FOWNER', 'FSETID', 'KILL', 'MKNOD', 'NET_BIND_SERVICE', 'NET_RAW', 'SETFCAP', 'SETGID', 'SETPCAP', 'SETUID', 'SYS_CHROOT'],
    )
  })
  it('root in a default container cannot mount or change the network; privileged can mount', () => {
    const t = rec('03-root-limits')
    expect(t).toContain('mount: permission denied')
    expect(can('default', 'mountFilesystems')).toBe(false)
    expect(t).toContain('Operation not permitted')
    expect(can('default', 'changeNetwork')).toBe(false)
    expect(t).toMatch(/mounted\n\(exit 0\)/)
    expect(can('privileged', 'mountFilesystems')).toBe(true)
  })
  it('the docker socket gives control of the daemon and the host filesystem', () => {
    const t = rec('01-docker-sock')
    expect(t).toMatch(/sandbox-host-file\n\(exit 0\)/)
    expect(can('docker-sock', 'readHostFiles')).toBe(true)
    expect(t).toMatch(/docker stop -t 1 devcore-victim\ndevcore-victim\n\(exit 0\)/)
    expect(can('docker-sock', 'controlOtherContainers')).toBe(true)
  })
  it('hardened: read-only root filesystem', () => {
    expect(rec('04-hardened')).toContain('touch: /etc/x: Read-only file system')
    expect(can('hardened', 'writeOwnRootFs')).toBe(false)
  })
})
