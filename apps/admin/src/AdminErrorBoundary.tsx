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
        <main
          style={{
            minHeight: '100vh',
            padding: 24,
            backgroundColor: 'var(--admin-bg, #09090b)',
            color: 'var(--admin-text-main, #fafafa)',
            fontFamily: 'Inter, system-ui, sans-serif',
          }}
        >
          <h1>Admin Console Error</h1>
          <p style={{ color: 'var(--admin-text-secondary, #a1a1aa)' }}>
            Reference ID: {this.state.correlationId}
          </p>
        </main>
      );
    }
    return this.props.children;
  }
}
