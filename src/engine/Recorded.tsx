import './engine.css'

// Truthful terminal: real output from a recorded run, with where/when it was recorded.
// Terminal colour codes (ESC[...m) are stripped; matching the ESC control character is the point.
// oxlint-disable-next-line no-control-regex
const ANSI = /\x1b\[[0-9;]*m/g

export function Recorded({ title, env, text }: { title: string; env: string; text: string }) {
  return (
    <figure className="recorded">
      <figcaption>
        <span className="badge recorded">Recorded</span> {title}
        <small>{env}</small>
      </figcaption>
      <pre tabIndex={0}>{text.replace(ANSI, '')}</pre>
    </figure>
  )
}
