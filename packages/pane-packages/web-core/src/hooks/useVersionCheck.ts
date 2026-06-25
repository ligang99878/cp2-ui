'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * useVersionCheck 配置项 / Hook options.
 */
export interface UseVersionCheckOptions {
  /**
   * 轮询间隔（毫秒），默认 5 分钟。
   * Polling interval in milliseconds. Defaults to 5 minutes.
   */
  interval?: number;
  /**
   * 版本端点，默认 `/api/version`。
   * Version endpoint URL. Defaults to `/api/version`.
   */
  endpoint?: string;
  /**
   * 是否启用轮询，默认仅在生产环境启用。
   * Whether the hook is enabled. Defaults to production-only.
   */
  enabled?: boolean;
}

/**
 * useVersionCheck 返回值 / Hook return shape.
 */
export interface UseVersionCheckReturn {
  /** 是否检测到新版本 / Whether a newer version is available */
  hasNewVersion: boolean;
  /** 当前运行版本 / Currently running build version */
  currentVersion: string;
  /** 服务端最新版本 / Latest version reported by the server */
  latestVersion: string;
  /** 立即刷新页面以加载新版本 / Reload the page to apply the new version */
  refresh: () => void;
  /** 忽略本次提示（直到下次版本变化）/ Dismiss the prompt until the next change */
  dismiss: () => void;
}

interface VersionPayload {
  version: string;
  buildTime?: string;
}

const DEFAULT_INTERVAL_MS = 5 * 60 * 1000;
const DEFAULT_ENDPOINT = '/api/version';

/**
 * 前端版本检测轮询 Hook。
 * Frontend version detection polling hook.
 *
 * 行为概述 / Behavior:
 * - 每 `interval` 毫秒轮询一次版本端点；
 *   Polls the version endpoint every `interval` ms.
 * - 比较当前构建版本（`import.meta.env.VITE_APP_VERSION`）与服务端返回值；
 *   Compares build-time version with the value returned by the server.
 * - 当版本不一致时将 `hasNewVersion` 置为 true，由调用方决定如何提示；
 *   Sets `hasNewVersion=true` on mismatch; the caller decides how to surface the prompt.
 * - 默认仅生产环境启用，开发环境直接禁用以免打扰；
 *   Disabled outside production by default to avoid noise during development.
 * - 页面不可见（`document.visibilityState !== 'visible'`）时暂停轮询；
 *   Pauses polling when the page is hidden.
 * - 网络错误静默失败，不影响业务体验；
 *   Network errors are swallowed silently to avoid impacting UX.
 * - 组件卸载时清理 interval 与监听器。
 *   Cleans up timers and listeners on unmount.
 *
 * @example
 * const { hasNewVersion, refresh, dismiss } = useVersionCheck();
 * if (hasNewVersion) showUpgradeNotice({ onConfirm: refresh, onCancel: dismiss });
 */
export function useVersionCheck(options?: UseVersionCheckOptions): UseVersionCheckReturn {
  const {
    interval = DEFAULT_INTERVAL_MS,
    endpoint = DEFAULT_ENDPOINT,
    enabled = process.env.NODE_ENV === 'production',
  } = options ?? {};

  const currentVersion = import.meta.env.VITE_APP_VERSION ?? 'unknown';

  const [latestVersion, setLatestVersion] = useState<string>(currentVersion);
  const [hasNewVersion, setHasNewVersion] = useState<boolean>(false);

  // 使用 ref 保留最近一次"用户已忽略"的版本号，避免重复提示。
  // Track the version the user dismissed so we don't re-prompt for the same one.
  const dismissedVersionRef = useRef<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchVersion = useCallback(async (): Promise<void> => {
    if (typeof window === 'undefined') return;
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;

    try {
      const res = await fetch(endpoint, {
        method: 'GET',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) return;
      const payload = (await res.json()) as VersionPayload;
      const remote = payload.version;
      if (typeof remote !== 'string' || remote.length === 0) return;

      setLatestVersion(remote);
      const isNewer = remote !== currentVersion;
      const dismissed = dismissedVersionRef.current === remote;
      setHasNewVersion(isNewer && !dismissed);
    } catch {
      // 静默失败：版本检测不应影响主流程。
      // Silent failure: version checks must never impact the main flow.
    }
  }, [endpoint, currentVersion]);

  const startPolling = useCallback(() => {
    if (timerRef.current !== null) return;
    timerRef.current = setInterval(() => {
      void fetchVersion();
    }, interval);
  }, [fetchVersion, interval]);

  const stopPolling = useCallback(() => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    if (typeof window === 'undefined') return;

    // 首次立即拉取一次，建立基线。
    // Fetch immediately on mount to establish a baseline.
    void fetchVersion();
    startPolling();

    const handleVisibility = (): void => {
      if (typeof document === 'undefined') return;
      if (document.visibilityState === 'visible') {
        void fetchVersion();
        startPolling();
      } else {
        stopPolling();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      stopPolling();
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [enabled, fetchVersion, startPolling, stopPolling]);

  const refresh = useCallback((): void => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  }, []);

  const dismiss = useCallback((): void => {
    dismissedVersionRef.current = latestVersion;
    setHasNewVersion(false);
  }, [latestVersion]);

  return {
    hasNewVersion,
    currentVersion,
    latestVersion,
    refresh,
    dismiss,
  };
}
