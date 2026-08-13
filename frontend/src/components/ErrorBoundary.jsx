import React from 'react'

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, errorInfo) {
    console.error('Uncaught error caught by ErrorBoundary:', error, errorInfo)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0b0f17] text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full glass-panel p-6 border-red-500/30 rounded-2xl flex flex-col gap-4 text-center">
            <div className="p-3 bg-red-500/20 text-red-400 rounded-full w-12 h-12 mx-auto flex items-center justify-center font-bold">
              ⚠️
            </div>
            <h2 className="text-xl font-bold text-slate-100">Application Error</h2>
            <p className="text-xs text-slate-400 font-mono bg-surface-tertiary p-3 rounded-lg text-left overflow-auto max-h-40">
              {this.state.error?.toString()}
            </p>
            <button
              onClick={() => {
                this.setState({ hasError: false, error: null })
                window.location.href = '/'
              }}
              className="btn-primary mt-2"
            >
              Reload Application
            </button>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
