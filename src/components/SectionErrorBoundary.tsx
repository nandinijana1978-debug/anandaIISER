import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertCircle, ArrowLeft, RefreshCw } from 'lucide-react';

interface SectionErrorBoundaryProps {
  sectionTitle: string;
  resetKey?: string;
  onNavigateHome?: () => void;
  onNavigateBack?: () => void;
  backLabel?: string;
  children: ReactNode;
}

interface SectionErrorBoundaryState {
  hasError: boolean;
  reloading: boolean;
  errorMessage: string;
}

async function clearStaleCaches(): Promise<void> {
  try {
    if (typeof window !== 'undefined' && 'caches' in window) {
      const names = await window.caches.keys();
      await Promise.all(names.map((name) => window.caches.delete(name)));
    }
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((reg) => reg.update().catch(() => undefined)));
    }
  } catch {
    // Ignore cache API failures cleanly
  }
}

export class SectionErrorBoundary extends Component<
  SectionErrorBoundaryProps,
  SectionErrorBoundaryState
> {
  constructor(props: SectionErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      reloading: false,
      errorMessage: '',
    };
  }

  static getDerivedStateFromError(error: Error): Partial<SectionErrorBoundaryState> {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unable to load this section.',
    };
  }

  componentDidUpdate(prevProps: SectionErrorBoundaryProps): void {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false, reloading: false, errorMessage: '' });
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(`${this.props.sectionTitle} load error:`, error, info);
  }

  handleReload = async () => {
    this.setState({ reloading: true });
    await clearStaleCaches();
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[70vh] bg-[#F4F5F7] text-[#0F171E] py-10 px-4 sm:px-6 flex items-center justify-center">
          <div className="max-w-lg w-full bg-white rounded-[28px] border border-[#E5E7EB] p-6 sm:p-8 shadow-[0_16px_40px_-24px_rgba(15,23,42,0.16)] space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{this.props.sectionTitle} · Load Interrupted</span>
            </div>

            <div className="space-y-2">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0F171E]">
                Could not load {this.props.sectionTitle}
              </h2>
              <p className="text-sm text-zinc-600 leading-relaxed">
                A network interruption or an older cached file prevented this section from opening. Click Reload to fetch the latest version without losing your navigation.
              </p>
            </div>

            {this.state.errorMessage && (
              <p className="text-xs font-mono bg-[#F4F5F7] border border-[#E2E5EA] rounded-xl px-3.5 py-2.5 text-zinc-600 break-words">
                {this.state.errorMessage}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                disabled={this.state.reloading}
                onClick={() => void this.handleReload()}
                className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-full bg-[#0F171E] hover:bg-zinc-800 text-white text-sm font-semibold cursor-pointer disabled:opacity-60 transition-colors"
              >
                <RefreshCw
                  className={`w-4 h-4 ${this.state.reloading ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{this.state.reloading ? 'Reloading...' : 'Reload'}</span>
              </button>

              {this.props.onNavigateBack && (
                <button
                  type="button"
                  onClick={this.props.onNavigateBack}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-full bg-[#F4F5F7] hover:bg-zinc-200 text-xs sm:text-sm font-semibold text-[#0F171E] cursor-pointer transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  <span>{this.props.backLabel || 'Go Back'}</span>
                </button>
              )}

              {this.props.onNavigateHome && (
                <button
                  type="button"
                  onClick={this.props.onNavigateHome}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-full bg-white border border-[#DFE3E8] hover:border-[#0F171E] text-xs sm:text-sm font-semibold text-[#0F171E] cursor-pointer transition-colors"
                >
                  <span>Back to Home</span>
                </button>
              )}
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
