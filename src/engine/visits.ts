import { useSyncExternalStore } from 'react'

// Last unit the learner opened, for the Resume panel. Local only, same pattern as progress.ts.
const KEY = 'devcore.lastVisit.v1'
export interface Visit { module: string; unit: string; at: number }

const listeners = new Set<() => void>()
let cache: Visit | null = read()

function read(): Visit | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return v && typeof v.module === 'string' && typeof v.unit === 'string' && typeof v.at === 'number' ? v : null
  } catch {
    return null
  }
}

function subscribe(fn: () => void) {
  listeners.add(fn)
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) { cache = read(); fn() } }
  addEventListener('storage', onStorage)
  return () => { listeners.delete(fn); removeEventListener('storage', onStorage) }
}

export function recordVisit(module: string, unit: string) {
  if (cache?.module === module && cache.unit === unit) return // revisits within a session keep the first timestamp
  cache = { module, unit, at: Date.now() }
  try { localStorage.setItem(KEY, JSON.stringify(cache)) } catch { /* storage blocked: stays in memory */ }
  listeners.forEach((l) => l())
}

export function useLastVisit(): Visit | null {
  return useSyncExternalStore(subscribe, () => cache)
}
