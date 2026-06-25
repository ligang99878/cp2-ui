'use client';

import { useEffect, useRef, useCallback } from 'react';
import { useNotificationStore, type MdmNotification } from '../stores/notification.store';

interface UseSSEOptions {
  /** SSE 端点 URL（完整地址） */
  url: string;
  /** 是否启用连接 */
  enabled?: boolean;
  /** 自动重连延迟（毫秒），默认 5000 */
  reconnectDelay?: number;
}

/**
 * SSE 实时通知 Hook
 *
 * 自动管理 EventSource 连接，接收变更通知并写入 Zustand store。
 * 支持自动重连。
 */
export function useSSE({ url, enabled = true, reconnectDelay = 5000 }: UseSSEOptions) {
  const eventSourceRef = useRef<EventSource | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const addNotification = useNotificationStore((s) => s.addNotification);
  const setConnected = useNotificationStore((s) => s.setConnected);

  const cleanup = useCallback(() => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    setConnected(false);
  }, [setConnected]);

  const connect = useCallback(() => {
    cleanup();
    if (!enabled || !url) return;

    const es = new EventSource(url);
    eventSourceRef.current = es;

    es.onopen = () => {
      setConnected(true);
    };

    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data) as Omit<MdmNotification, 'receivedAt'>;
        addNotification({
          ...data,
          receivedAt: new Date().toISOString(),
        });
      } catch {
        // 忽略非 JSON 消息
      }
    };

    es.onerror = () => {
      es.close();
      eventSourceRef.current = null;
      setConnected(false);

      // 自动重连
      if (enabled) {
        reconnectTimerRef.current = setTimeout(() => {
          connect();
        }, reconnectDelay);
      }
    };
  }, [url, enabled, reconnectDelay, cleanup, addNotification, setConnected]);

  useEffect(() => {
    connect();
    return cleanup;
  }, [connect, cleanup]);
}
