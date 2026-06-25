'use client';

import React, { useEffect } from 'react';
import { App } from 'antd';
import { QueryClientProvider } from '@tanstack/react-query';
import { getQueryClient } from '../lib/query-client';
import { setMutationErrorHandler } from '../lib/query-client';

/** 从后端结构化错误中提取可读消息 */
function extractErrorMessage(error: Error & { status?: number; data?: { message?: string }; isNetworkError?: boolean }): string {
  if (error.data?.message) return error.data.message;
  if (error.isNetworkError) return '网络连接失败，请检查网络后重试';
  return error.message || '操作失败，请稍后重试';
}

export default function QueryProvider({ children }: { children: React.ReactNode }) {
  const queryClient = getQueryClient();
  const { message } = App.useApp();

  useEffect(() => {
    setMutationErrorHandler((error) => {
      const msg = extractErrorMessage(error as Error & { status?: number; data?: { message?: string }; isNetworkError?: boolean });
      message.error(msg);
    });
    return () => setMutationErrorHandler(null);
  }, [message]);

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
