import { useCallback, useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'
const KEY = 'devcore.theme'
const listeners = new Set<() => void>()

const current = (): Theme => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark')

// The inline script in index.html sets data-theme before paint; this hook reads, toggles and persists it.
export function useTheme(): [Theme, () => void] {
  const theme = useSyncExternalStore(
    (fn) => { listeners.add(fn); return () => { listeners.delete(fn) } },
    current,
  )
  const toggle = useCallback(() => {
    const next: Theme = current() === 'light' ? 'dark' : 'light'
    document.documentElement.dataset.theme = next
    try { localStorage.setItem(KEY, next) } catch { /* blocked storage: theme lasts for this visit */ }
    listeners.forEach((l) => l())
  }, [])
  return [theme, toggle]
}
