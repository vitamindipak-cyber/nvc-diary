import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    let message = 'केही समस्या देखियो। कृपया पेज रिफ्रेस गरी पुनः प्रयास गर्नुहोस्।';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        if (parsed.error.includes('permission') || parsed.error.includes('insufficient')) {
          message = 'डाटा सुरक्षित गर्न वा पढ्न अनुमति छैन। कृपया पुनः लगइन गर्नुहोस्।';
        } else if (parsed.error.includes('Quota exceeded')) {
          message = 'आजको Firebase डाटाबेस सीमा सकिएको छ। भोलि पुनः प्रयास गर्नुहोस्।';
        }
      }
    } catch {
      // Keep friendly Nepali fallback message
    }
    return { hasError: true, message };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled UI Error:', error, info);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6">
          <div className="nvc-card-surface rounded-3xl p-8 max-w-md w-full text-center">
            <h1 className="text-xl font-semibold text-slate-900 mb-3">प्रणाली त्रुटि</h1>
            <p className="text-slate-700 text-sm mb-6 leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-2.5 rounded-full bg-[#2554c7] hover:bg-[#1d44a6] text-white text-sm font-medium transition-colors"
            >
              पुनः प्रयास गर्नुहोस्
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
