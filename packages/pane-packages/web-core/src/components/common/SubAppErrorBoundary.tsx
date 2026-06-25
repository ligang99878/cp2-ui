'use client';

import React, { Component, type ReactNode, type ErrorInfo } from 'react';
import { Button } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { designTokens } from '../../styles/design-tokens';
import { FriendlyErrorState } from './FriendlyErrorState';

export interface SubAppErrorBoundaryProps {
  children: ReactNode;
  /** Display name of the sub-app, e.g. "mdg" */
  subAppName?: string;
  /** Component key that failed, e.g. "mdg/ItemsPage" */
  componentKey?: string;
}

interface SubAppErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

/**
 * React Error Boundary that catches rendering errors in individual
 * sub-app tab components. Prevents one tab from crashing the entire dashboard.
 */
export class SubAppErrorBoundary extends Component<
  SubAppErrorBoundaryProps,
  SubAppErrorBoundaryState
> {
  constructor(props: SubAppErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): SubAppErrorBoundaryState {
    return { hasError: true, error };
  }

  override componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error(
      `[Shell] Error in ${this.props.componentKey ?? 'unknown component'}:`,
      error,
      errorInfo,
    );
  }

  private handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  override render() {
    if (this.state.hasError) {
      const { subAppName, componentKey } = this.props;
      const subtitle = componentKey
        ? `${subAppName ?? '子应用'} 的 ${componentKey} 组件发生了错误`
        : `${subAppName ?? '子应用'} 组件发生了错误`;

      return (
        <FriendlyErrorState
          variant="generic"
          title="模块加载异常"
          description={subtitle}
          fullHeight={false}
          actions={
            <Button
              type="primary"
              icon={<ReloadOutlined />}
              onClick={this.handleRetry}
            >
              重新加载
            </Button>
          }
        >
          {process.env.NODE_ENV === 'development' && this.state.error ? (
            <details style={{ whiteSpace: 'pre-wrap', fontSize: designTokens.fontSizeSm, color: designTokens.colorTextQuaternary, marginTop: designTokens.spacingMd }}>
              <summary style={{ cursor: 'pointer', marginBottom: 8 }}>错误详情</summary>
              {this.state.error.message}
              {this.state.error.stack && (
                <>
                  {'\n\n'}
                  {this.state.error.stack}
                </>
              )}
            </details>
          ) : null}
        </FriendlyErrorState>
      );
    }

    return this.props.children;
  }
}
