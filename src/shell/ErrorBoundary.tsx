import { Component, type ReactNode } from 'react'

// Catches a failed lazy chunk (offline, or a new deploy replaced the file) so the page isn't left blank.
// Shell keys it by route, so navigating away resets it.
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="page" role="alert">
        <h1>Couldn't load this page</h1>
        <p className="lead">The page failed to load. This usually means the network dropped, or the site was updated while this tab was open.</p>
        <p>
          <button type="button" className="clay-btn primary" onClick={() => location.reload()}>Reload</button>{' '}
          <a href="#/">Go home</a>
        </p>
      </div>
    )
  }
}
