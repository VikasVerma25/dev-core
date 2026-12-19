import './dock.css'

// Decorative only: a whale carrying a stack of containers, flat SVG (no library). c = container colour, from the accent unless given.
const BOXES = [
  { x: 58, y: 96, c: '70%', id: 0 }, { x: 94, y: 96, c: '90%', id: 1 }, { x: 130, y: 96, c: '56%', id: 2 },
  { x: 76, y: 78, c: '88%', id: 3 }, { x: 112, y: 78, w: '#E0A23A', id: 4 },
  { x: 94, y: 60, c: '66%', id: 5 },
]

export function DockHero() {
  return (
    <div className="dk-scene" aria-hidden="true">
      <svg className="dk-whale" viewBox="0 44 250 152" fill="none">
        <defs>
          <pattern id="dk-rib" width="5" height="4" patternUnits="userSpaceOnUse"><rect width="1.4" height="4" fill="#000" fillOpacity="0.2" /></pattern>
        </defs>
        <g transform="translate(0 80)">
        <path className="wh-body" d="M178 46C200 50 212 40 214 24c-10-2-18-10-24-18 16 2 26 6 30 14 4-8 14-14 26-14-4 16-12 26-20 34-6 12-22 22-48 22Z" />
        <path className="wh-body" d="M10 66C10 42 42 32 86 32c36 0 70 4 94 14l2 16c-32 28-82 38-120 32C30 90 10 80 10 66Z" />
        <path className="wh-belly" d="M16 72c10 18 44 26 84 24 34-2 62-14 82-32-4 10-8 16-14 22-20 18-56 24-86 20C50 102 22 92 16 72Z" />
        <path className="wh-rib" d="M30 80l18 4M48 84l18 3M66 87l18 2" />
        <path className="wh-fin" d="M72 76c8 14 26 18 38 10-10-3-18-10-22-18Z" />
        <circle className="wh-eye" cx="34" cy="56" r="3.2" />
        <path className="wh-smile" d="M12 68c14 6 30 6 44 0" />
        <path className="wh-foam" d="M20 98c-8 0-12-6-8-11 3-5 10-5 14-1 3-6 12-7 17-2 5-4 13-1 14 5 6-1 11 3 10 8 7 0 11 6 7 10H24c-6 0-10-4-4-9Z" />
        <path className="wh-foam" d="M150 102c-6 0-9-5-6-9 3-4 9-4 12-1 3-5 11-5 14-1 5-2 11 1 11 6 5 0 8 5 5 8h-36Z" />
        </g>
        {BOXES.map((b) => (
          <g key={b.id} className="ct" style={{ '--c': b.w ?? `color-mix(in srgb, var(--acc) ${b.c}, var(--bg))`, '--i': b.id } as React.CSSProperties}>
            <rect className="ft" x={b.x} y={b.y} width="34" height="18" />
            <rect x={b.x} y={b.y} width="34" height="18" fill="url(#dk-rib)" />
            <polygon className="tp" points={`${b.x},${b.y} ${b.x + 7},${b.y - 5} ${b.x + 41},${b.y - 5} ${b.x + 34},${b.y}`} />
            <polygon className="sd" points={`${b.x + 34},${b.y} ${b.x + 41},${b.y - 5} ${b.x + 41},${b.y + 13} ${b.x + 34},${b.y + 18}`} />
          </g>
        ))}
      </svg>
    </div>
  )
}
