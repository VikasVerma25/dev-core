// How much disk a container's logs take over time, per logging setup.
// Bytes on disk per line are measured from the recordings (Docker 29.10.2, a 75-character access-log line):
// json-file 6972 KiB / 50,000 lines; local 4,994,841 B / 50,000 lines (local compresses only rotated files, so the
// active file is uncompressed and rotated files would be smaller: not modelled). Caps come from the docs:
// json-file unlimited by default; local defaults to 20m x 5 files; size suffixes are decimal (1m = 1,000,000 B,
// recorded). Simplification: a steady line rate, one container.
export type Setup = 'json-default' | 'json-rotated' | 'local-default'

export const BYTES_PER_LINE: Record<'json' | 'local', number> = { json: (6972 * 1024) / 50000, local: 4994841 / 50000 }

export const SETUPS: Record<Setup, { label: string; flags: string; perLine: number; cap: number }> = {
  'json-default': { label: 'json-file, defaults', flags: '', perLine: BYTES_PER_LINE.json, cap: Infinity },
  'json-rotated': { label: 'json-file, max-size=10m, max-file=3', flags: '--log-opt max-size=10m --log-opt max-file=3', perLine: BYTES_PER_LINE.json, cap: 3 * 10e6 },
  'local-default': { label: 'local, defaults', flags: '--log-driver local', perLine: BYTES_PER_LINE.local, cap: 5 * 20e6 },
}

export const GB = 1e9

export interface Growth {
  bytesPerDay: number
  usedAfter: (days: number) => number
  daysUntilFull: number | null // null: capped below the free space
  historyHours: number // how far back docker logs can still reach once the cap is hit
}

export function growth(setup: Setup, linesPerSecond: number, freeBytes: number): Growth {
  const s = SETUPS[setup]
  const bytesPerDay = linesPerSecond * 86400 * s.perLine
  return {
    bytesPerDay,
    usedAfter: (days) => Math.min(s.cap, bytesPerDay * days),
    daysUntilFull: s.cap >= freeBytes ? freeBytes / bytesPerDay : null,
    historyHours: s.cap === Infinity ? Infinity : (s.cap / bytesPerDay) * 24,
  }
}

// Lines docker logs can still show under json-file rotation: the active file can be anywhere from empty to full.
export const keptLines = (maxSize: number, maxFile: number, perLine: number) =>
  [((maxFile - 1) * maxSize) / perLine, (maxFile * maxSize) / perLine] as const
