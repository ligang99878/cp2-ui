import { ReloadOutlined, WarningOutlined } from '@ant-design/icons';
import { Button, Result, Typography } from 'antd';
import React, { Component, type ErrorInfo, type ReactNode } from 'react';

const { Text } = Typography;

interface Props {
  children: ReactNode;
  /** Optional fallback UI renderer */
  fallback?: (error: Error, resetError: () => void) => ReactNode;
  /** Optional callback when error is caught */
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

/**
 * React Error Boundary — catches render-time errors in the component tree
 * below, displays a user-friendly fallback UI, and logs errors for debugging.
 *
 * Uses a class component because React Error Boundaries only work with class
 * components (componentDidCatch / getDerivedStateFromError lifecycle hooks).
 */
export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    // Update state so the next render shows the fallback UI.
    return { hasError: true, error };
  }

  override componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    // Log the error with full component stack for debugging
    console.error(
      '[ErrorBoundary] Uncaught render error:',
      error,
      '\nComponent stack:',
      errorInfo.componentStack,
    );

    // Call optional external handler
    this.props.onError?.(error, errorInfo);
  }

  handleReset = (): void => {
    this.setState({ hasError: false, error: null });
  };

  override render(): ReactNode {
    if (this.state.hasError) {
      // Use custom fallback if provided
      if (this.props.fallback) {
        return this.props.fallback(
          this.state.error ?? new Error('Unknown error'),
          this.handleReset,
        );
      }

      // Default fallback UI — Chinese user-friendly message
      return (
        <Result
          status="error"
          icon={<WarningOutlined />}
          title="页面出现了一些问题"
          subTitle={
            <Text type="secondary">
              抱歉，当前页面加载时发生错误。请尝试刷新页面，如果问题仍然存在，请联系管理员。
            </Text>
          }
          extra={[
            <Button
              key="reload"
              type="primary"
              icon={<ReloadOutlined />}
              onClick={() => window.location.reload()}
            >
              刷新页面
            </Button>,
            <Button
              key="retry"
              onClick={this.handleReset}
            >
              重试
            </Button>,
          ]}
          className="mt-20"
        />
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
