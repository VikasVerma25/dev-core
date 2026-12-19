import { Analytics } from '@vercel/analytics/react'
import { Shell } from './shell/Shell'

export default function App() {
  return (
    <>
      <Shell />
      <Analytics />
    </>
  )
}
