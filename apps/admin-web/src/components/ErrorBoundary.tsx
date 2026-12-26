'use client';

import { Component, ReactNode } from 'react';
import { Button } from './ui';
import { IconAlertTriangle } from './icons';

interface State {
  err: Error | null;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { err: null };

  static getDerivedStateFromError(err: Error): State {
    return { err };
  }

  componentDidCatch(err: Error) {
    // eslint-disable-next-line no-console
    console.error('UI error boundary:', err);
  }

  reset = () => this.setState({ err: null });

  render() {
    if (this.state.err) {
      return (
        <main className="flex min-h-screen items-center justify-center bg-surface p-6">
          <div
            role="alert"
            className="w-full max-w-md rounded-xl border border-border bg-canvas p-6 text-center motion-safe:animate-fade-in"
          >
            <div className="mx-auto mb-4 flex h-10 w-10 items-center justify-center rounded-full border border-danger-border bg-danger-soft text-danger">
              <IconAlertTriangle className="h-5 w-5" />
            </div>
            <h1 className="text-lg font-semibold text-text-primary">This page could not render</h1>
            <p className="mt-1.5 break-words font-mono text-xs text-text-secondary">{this.state.err.message}</p>
            <p className="mt-2 text-sm text-text-secondary">Reload the page or try again.</p>
            <Button variant="primary" onClick={this.reset} className="mt-5">
              Try again
            </Button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
