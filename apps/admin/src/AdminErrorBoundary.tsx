import { Component, type ErrorInfo, type ReactNode } from 'react';
import { createCorrelationId } from '@ramp-flow/api';
import { createLogger } from '@ramp-flow/config';

const logger = createLogger('admin-console');

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  correlationId: string | null;
}

export class AdminErrorBoundary extends Component<Props, State> {
  override state: State = {
    hasError: false,
    correlationId: null,
  };

  static getDerivedStateFromError(): State {
    return {
      hasError: true,
      correlationId: createCorrelationId(),
    };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    const correlationId = this.state.correlationId ?? createCorrelationId();
    logger.error('Unhandled admin console error', correlationId, error, {
      componentStack: info.componentStack ?? '',
    });
  }

  override render(): ReactNode {
    if (this.state.hasError) {
      return (
        <main style={{ padding: 24, fontFamily: 'system-ui, sans-serif' }}>
          <h1>Admin Console Error</h1>
          <p>Reference ID: {this.state.correlationId}</p>
        </main>
      );
    }
    return this.props.children;
  }
}
