import { useCallback, useSyncExternalStore } from 'react'
import type { Rung } from './RungRail'

// Progress = rungs a learner has proved, per unit. Local only (no accounts in v1).
const KEY = 'devcore.progress.v1'
export type Store = Record<string, Rung[]> // "module/unit" -> proved rungs

const listeners = new Set<() => void>()
let cache: Store = read()

function read(): Store {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {}
  } catch {
    return {}
  }
}

function subscribe(fn: () => void) {
  listeners.add(fn)
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) { cache = read(); fn() }
  }
  addEventListener('storage', onStorage)
  return () => { listeners.delete(fn); removeEventListener('storage', onStorage) }
}

export function proveRung(unitKey: string, rung: Rung) {
  if (cache[unitKey]?.includes(rung)) return
  cache = { ...cache, [unitKey]: [...(cache[unitKey] ?? []), rung].sort() }
  try { localStorage.setItem(KEY, JSON.stringify(cache)) } catch { /* storage full or blocked: progress stays in memory */ }
  listeners.forEach((l) => l())
}

export function useProgress(): Store {
  return useSyncExternalStore(subscribe, () => cache)
}

export function useUnitProgress(unitKey: string): [Set<Rung>, (r: Rung) => void] {
  const store = useProgress()
  const prove = useCallback((r: Rung) => proveRung(unitKey, r), [unitKey])
  return [new Set(store[unitKey] ?? []), prove]
}
