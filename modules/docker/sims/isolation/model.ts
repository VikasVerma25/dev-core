// What can a compromised process in a container do? Capability decoding plus the setups recorded in the sandbox.
// Linux capability numbers (include/uapi/linux/capability.h), 0-37 as present on the recorded kernel.
export const CAP_NAMES = [
  'CHOWN', 'DAC_OVERRIDE', 'DAC_READ_SEARCH', 'FOWNER', 'FSETID', 'KILL', 'SETGID', 'SETUID', 'SETPCAP', 'LINUX_IMMUTABLE',
  'NET_BIND_SERVICE', 'NET_BROADCAST', 'NET_ADMIN', 'NET_RAW', 'IPC_LOCK', 'IPC_OWNER', 'SYS_MODULE', 'SYS_RAWIO', 'SYS_CHROOT',
  'SYS_PTRACE', 'SYS_PACCT', 'SYS_ADMIN', 'SYS_BOOT', 'SYS_NICE', 'SYS_RESOURCE', 'SYS_TIME', 'SYS_TTY_CONFIG', 'MKNOD', 'LEASE',
  'AUDIT_WRITE', 'AUDIT_CONTROL', 'SETFCAP', 'MAC_OVERRIDE', 'MAC_ADMIN', 'SYSLOG', 'WAKE_ALARM', 'BLOCK_SUSPEND', 'AUDIT_READ',
]

export function decodeCaps(hex: string): string[] {
  const v = BigInt(`0x${hex}`)
  return CAP_NAMES.filter((_, i) => (v >> BigInt(i)) & 1n)
}

export type Setup = 'default' | 'hardened' | 'privileged' | 'docker-sock'
export type Action = 'readHostFiles' | 'controlOtherContainers' | 'mountFilesystems' | 'changeNetwork' | 'writeOwnRootFs'

export const SETUPS: Record<Setup, { label: string; flags: string; capsHex: string }> = {
  hardened: { label: 'hardened', flags: '--user 10001 --cap-drop ALL --read-only --security-opt no-new-privileges', capsHex: '0000000000000000' },
  default: { label: 'default', flags: '', capsHex: '00000000a80425fb' },
  privileged: { label: '--privileged', flags: '--privileged', capsHex: '0000003fffffffff' },
  'docker-sock': { label: 'docker.sock mounted', flags: '-v /var/run/docker.sock:/var/run/docker.sock', capsHex: '00000000a80425fb' },
}

export const ACTIONS: Record<Action, string> = {
  readHostFiles: "read the host's files",
  controlOtherContainers: 'stop or start other containers',
  mountFilesystems: 'mount filesystems',
  changeNetwork: 'change network interfaces',
  writeOwnRootFs: 'write to its own root filesystem',
}

export function can(setup: Setup, action: Action): boolean {
  const caps = decodeCaps(SETUPS[setup].capsHex)
  switch (action) {
    case 'readHostFiles':
    case 'controlOtherContainers':
      // the socket lets it ask the daemon for anything, e.g. a new container with / mounted
      return setup === 'docker-sock' || (setup === 'privileged' && action === 'readHostFiles')
    case 'mountFilesystems':
      return caps.includes('SYS_ADMIN') || setup === 'docker-sock'
    case 'changeNetwork':
      return caps.includes('NET_ADMIN') || setup === 'docker-sock'
    case 'writeOwnRootFs':
      return setup !== 'hardened'
  }
}
