import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Ocurrió un error inesperado.' };
  }

  componentDidCatch(error: Error) {
    console.error('Giga Music UI Boundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#06070c] p-6 text-slate-100">
          <div className="liquid-glass max-w-md rounded-3xl p-8 text-center">
            <h1 className="font-display text-xl font-semibold text-white">
              Algo se desincronizó
            </h1>
            <p className="mt-2 text-sm text-slate-300">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 min-h-[44px] rounded-full bg-white px-6 text-sm font-medium text-slate-950 transition hover:bg-slate-200"
            >
              Recargar aplicación
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
