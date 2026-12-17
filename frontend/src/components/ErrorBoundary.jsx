import { Component } from 'react'

/** Shows a way out instead of a blank page if a screen fails to display. */
export default class ErrorBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="grid h-dvh place-content-center justify-items-center gap-4 p-6 text-center">
        <p>This page could not be displayed.</p>
        <a href="/feed" className="btn btn-primary">Back to the feed</a>
      </div>
    )
  }
}
