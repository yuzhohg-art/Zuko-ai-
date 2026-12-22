import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RotateCcw } from 'lucide-react';
import { ZukoMark3D } from './ZukoMark3D';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    let readable = 'Something unexpected happened. Please reload to continue.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed.error && parsed.error.length < 220) {
        readable = parsed.error;
      }
    } catch {
      if (error.message && error.message.length < 220) {
        readable = error.message;
      }
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('ZUKO AI UI ErrorBoundary:', error, info.componentStack);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F6F3ED] dark:bg-[#040406] text-[#141311] dark:text-[#F6F2E9] p-6">
          <div className="zuko-glass zuko-animated-border is-active max-w-md w-full rounded-[24px] p-7 text-center flex flex-col items-center space-y-4">
            <ZukoMark3D size="md" float />
            <h1 className="font-display text-xl font-semibold">ZUKO AI hit a snag</h1>
            <p className="text-sm text-[#5E5A52] dark:text-[#A8A092] leading-relaxed">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="zuko-btn-gold inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold rounded-xl cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reload app
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
