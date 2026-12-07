import React from 'react';
import { StudentOSLogo } from './StudentOSLogo';
import { STUDENT_STATE_STORAGE_KEYS, STUDENT_STATE_VERSION_KEY } from '../utils/studentState';

interface ErrorBoundaryState {
  hasError: boolean;
}

export const CLEARABLE_STUDENTOS_STORAGE_KEYS: readonly string[] = [
  ...Object.values(STUDENT_STATE_STORAGE_KEYS),
  STUDENT_STATE_VERSION_KEY,
  'studentos_tasks',
  'studentos_activity',
];

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    console.error('StudentOS ErrorBoundary caught an error:', error, errorInfo);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleClearAndReload = () => {
    const confirmed = window.confirm(
      'Clear saved StudentOS data and reload? Your subjects, planner schedule, and chat history stored in this browser will be deleted.'
    );
    if (!confirmed) return;

    try {
      for (const key of CLEARABLE_STUDENTOS_STORAGE_KEYS) {
        window.localStorage.removeItem(key);
      }
    } catch {
      // Ignore storage errors and reload anyway
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#F7F8FC] flex items-center justify-center p-6 font-sans text-slate-900 antialiased">
        <div className="w-full max-w-md bg-white border border-[#E5E9F2] rounded-2xl p-8 text-center shadow-xs space-y-5">
          <div className="flex justify-center">
            <StudentOSLogo size="lg" />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-display text-xl font-semibold text-slate-900">
              Something went wrong
            </h1>
            <p className="text-sm text-slate-500">
              An unexpected error interrupted this view. Reload the page to continue.
            </p>
          </div>
          <div className="flex flex-col items-center gap-3 pt-1">
            <button
              type="button"
              onClick={this.handleReload}
              className="btn-tactile w-full px-4 py-2.5 text-xs font-semibold text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 cursor-pointer"
            >
              Reload
            </button>
            <button
              type="button"
              onClick={this.handleClearAndReload}
              className="text-xs font-medium text-slate-500 hover:text-slate-700 cursor-pointer"
            >
              Clear saved data and reload
            </button>
          </div>
        </div>
      </div>
    );
  }
}
