import { useEffect, useState } from 'react'
import './engine.css'

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// Shared frame controls for every instrument: step, play, scrub, reset. Same keys everywhere (←/→, space, Home).
export function Player({
  count,
  index,
  onIndex,
  label,
  interval = 1400,
}: {
  count: number
  index: number
  onIndex: (i: number) => void
  label: string
  interval?: number
}) {
  const [playing, setPlaying] = useState(false)
  const last = count - 1
  const active = playing && index < last

  useEffect(() => {
    if (!active) return
    const t = setTimeout(() => onIndex(index + 1), reduced() ? 0 : interval)
    return () => clearTimeout(t)
  }, [active, index, interval, onIndex])

  const onKey = (e: React.KeyboardEvent) => {
    const k = { ArrowRight: Math.min(last, index + 1), ArrowLeft: Math.max(0, index - 1), Home: 0, End: last }[e.key]
    if (k !== undefined) { e.preventDefault(); onIndex(k) }
    if (e.key === ' ') { e.preventDefault(); setPlaying(!active) }
  }

  return (
    <div className="player" role="group" aria-label={`${label} controls`} onKeyDown={onKey}>
      <button type="button" className="clay-btn tiny" onClick={() => onIndex(0)} aria-label="Reset" disabled={index === 0}>⟲</button>
      <button type="button" className="clay-btn tiny" onClick={() => onIndex(index - 1)} aria-label="Previous step" disabled={index === 0}>◀</button>
      <button type="button" className="clay-btn tiny" onClick={() => (index >= last ? (onIndex(0), setPlaying(true)) : setPlaying(!active))} aria-label={active ? 'Pause' : 'Play'}>
        {active ? '❚❚' : '▶'}
      </button>
      <button type="button" className="clay-btn tiny" onClick={() => onIndex(index + 1)} aria-label="Next step" disabled={index >= last}>▶|</button>
      <input
        type="range" min={0} max={last} value={index} onChange={(e) => onIndex(Number(e.target.value))}
        aria-label={`${label} step`} aria-valuetext={`Step ${index + 1} of ${count}`}
      />
      <span className="player-count">{index + 1}/{count}</span>
    </div>
  )
}
