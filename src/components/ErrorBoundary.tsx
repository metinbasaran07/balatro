import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected application error',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-screen h-screen bg-[#151c24] text-white flex items-center justify-center p-6">
          <div className="max-w-lg w-full balatro-panel rounded-2xl p-6 text-center flex flex-col gap-4">
            <h1 className="font-display font-bold text-2xl text-[#fe5f55]">
              Something went wrong
            </h1>
            <p className="text-sm text-slate-300 break-words bg-[#11161c] rounded-xl p-3 border border-slate-700">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-3 rounded-xl bg-[#009dff] text-white font-display font-bold text-lg uppercase balatro-btn cursor-pointer self-center"
            >
              Reload
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
