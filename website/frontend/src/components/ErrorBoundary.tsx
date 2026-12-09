import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  override state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Unhandled UI error:', error, info);
  }

  override render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-parchment-100 px-4 py-12 text-ink-900">
          <div className="max-w-md w-full rounded-2xl border border-parchment-300 bg-parchment-50 p-6 text-center shadow-sm space-y-4">
            <h1 className="font-serif text-2xl font-bold text-burgundy-900">
              Something went wrong / ችግር አጋጥሟል
            </h1>
            <p className="text-sm text-ink-700">
              An unexpected display error occurred. Please reload the page to continue.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center rounded-xl bg-burgundy-800 px-4 py-2 text-xs font-semibold text-parchment-50 hover:bg-burgundy-900"
            >
              Reload / ገጹን እንደገና ጫን
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
