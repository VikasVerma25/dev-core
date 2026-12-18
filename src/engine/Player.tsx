import { useEffect, useState } from 'react'
import './engine.css'

const Icon = ({ d }: { d: string }) => (
  <svg className="icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
)
const ICON = {
  reset: 'M3 8a5 5 0 1 0 1.8-3.8M3 2.5v3h3',
  prev: 'M10.5 3.5L5.5 8l5 4.5',
  play: 'M5 3l8 5-8 5z',
  pause: 'M5.5 3v10M10.5 3v10',
  next: 'M5.5 3.5L10.5 8l-5 4.5',
}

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
      <button type="button" className="clay-btn tiny" onClick={() => onIndex(0)} aria-label="Reset" disabled={index === 0}><Icon d={ICON.reset} /></button>
      <button type="button" className="clay-btn tiny" onClick={() => onIndex(index - 1)} aria-label="Previous step" disabled={index === 0}><Icon d={ICON.prev} /></button>
      <button type="button" className="clay-btn tiny" onClick={() => (index >= last ? (onIndex(0), setPlaying(true)) : setPlaying(!active))} aria-label={active ? 'Pause' : 'Play'}>
        <Icon d={active ? ICON.pause : ICON.play} />
      </button>
      <button type="button" className="clay-btn tiny" onClick={() => onIndex(index + 1)} aria-label="Next step" disabled={index >= last}><Icon d={ICON.next} /></button>
      <input
        type="range" min={0} max={last} value={index} onChange={(e) => onIndex(Number(e.target.value))}
        aria-label={`${label} step`} aria-valuetext={`Step ${index + 1} of ${count}`}
      />
      <span className="player-count">{index + 1}/{count}</span>
    </div>
  )
}
