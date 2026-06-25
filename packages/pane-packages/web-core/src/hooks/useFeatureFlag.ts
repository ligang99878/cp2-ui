'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Feature Flag 端点
 * Feature flag endpoint (proxied via Next.js to the MDM backend).
 */
const FEATURE_FLAGS_ENDPOINT = '/api/mdm/feature-flags/tenant';

/**
 * sessionStorage 缓存 key
 * sessionStorage cache key.
 */
const FF_CACHE_KEY = 'ff:cache';

/**
 * 缓存 TTL（毫秒）—— 5 分钟
 * Cache TTL in milliseconds — 5 minutes.
 */
const FF_CACHE_TTL_MS = 5 * 60 * 1000;

/**
 * 自动刷新间隔（毫秒）—— 与 TTL 对齐
 * Auto-refresh interval in milliseconds, aligned with the TTL.
 */
const FF_REFRESH_INTERVAL_MS = FF_CACHE_TTL_MS;

interface FlagCacheEntry {
  /** 拉取时间戳（ms） / Fetched timestamp in ms */
  fetchedAt: number;
  /** 状态映射 / Flag state map */
  flags: Record<string, boolean>;
}

/**
 * useFeatureFlags 返回值 / Hook return shape.
 */
export interface UseFeatureFlagsReturn {
  /** 所有 flag 状态 / All flag states */
  flags: Record<string, boolean>;
  /** 加载中 / Loading state */
  loading: boolean;
  /** 手动刷新 / Manual refresh */
  refresh: () => void;
}

/**
 * useFeatureFlag 返回值 / Single-flag hook return shape.
 */
export interface UseFeatureFlagReturn {
  /** 功能是否启用 / Whether feature is enabled */
  enabled: boolean;
  /** 加载中 / Loading state */
  loading: boolean;
}

/**
 * 读取 sessionStorage 缓存（仅在浏览器环境）。
 * Read sessionStorage cache (browser only).
 */
function readCache(): FlagCacheEntry | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(FF_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FlagCacheEntry;
    if (
      typeof parsed?.fetchedAt !== 'number' ||
      typeof parsed?.flags !== 'object' ||
      parsed.flags === null
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/**
 * 写入 sessionStorage 缓存。
 * Write sessionStorage cache.
 */
function writeCache(entry: FlagCacheEntry): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(FF_CACHE_KEY, JSON.stringify(entry));
  } catch {
    // 配额或隐私模式下静默失败 / Silent failure on quota or privacy mode.
  }
}

/**
 * 判断缓存是否仍在 TTL 内。
 * Whether the cache entry is still within TTL.
 */
function isFresh(entry: FlagCacheEntry | null): boolean {
  return entry !== null && Date.now() - entry.fetchedAt < FF_CACHE_TTL_MS;
}

/**
 * useFeatureFlags - 批量功能开关 Hook
 * Batch Feature Flags Hook
 *
 * 一次性获取当前租户的所有功能开关状态。
 *
 * 行为概述 / Behavior:
 * - 首次挂载：若 sessionStorage 缓存仍在 5 分钟 TTL 内，立即返回；否则发起拉取。
 *   On first mount: hit sessionStorage if fresh; otherwise fetch.
 * - 周期：每 5 分钟自动刷新一次。
 *   Auto refresh every 5 minutes.
 * - 失败：返回上次缓存结果（即便已过期），loading=false。
 *   On error: fall back to last cached snapshot (even if stale), loading=false.
 */
export function useFeatureFlags(): UseFeatureFlagsReturn {
  const cachedRef = useRef<FlagCacheEntry | null>(null);
  if (cachedRef.current === null) {
    cachedRef.current = readCache();
  }

  const initialFresh = isFresh(cachedRef.current);
  const [flags, setFlags] = useState<Record<string, boolean>>(
    cachedRef.current?.flags ?? {},
  );
  const [loading, setLoading] = useState<boolean>(!initialFresh);

  const fetchFlags = useCallback(async (): Promise<void> => {
    if (typeof window === 'undefined') return;
    try {
      const res = await fetch(FEATURE_FLAGS_ENDPOINT, {
        method: 'GET',
        credentials: 'include',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) {
        // 网络错误降级：保留旧值，仅关闭 loading
        // Network error fallback: keep stale value, just clear loading.
        setLoading(false);
        return;
      }
      const payload = (await res.json()) as Record<string, boolean>;
      const entry: FlagCacheEntry = {
        fetchedAt: Date.now(),
        flags: payload,
      };
      cachedRef.current = entry;
      writeCache(entry);
      setFlags(payload);
      setLoading(false);
    } catch {
      // 静默失败：返回上次缓存结果
      // Silent failure: keep last cached snapshot.
      setLoading(false);
    }
  }, []);

  const refresh = useCallback((): void => {
    setLoading(true);
    void fetchFlags();
  }, [fetchFlags]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (!isFresh(cachedRef.current)) {
      void fetchFlags();
    }

    const timer = window.setInterval(() => {
      void fetchFlags();
    }, FF_REFRESH_INTERVAL_MS);

    return () => {
      window.clearInterval(timer);
    };
  }, [fetchFlags]);

  return { flags, loading, refresh };
}

/**
 * useFeatureFlag - 功能开关 Hook
 * Feature Flag Hook
 *
 * 从服务端获取当前租户的功能开关状态，支持缓存和自动刷新。
 * Fetches the current tenant's flag state with caching and auto refresh.
 *
 * 内部委托 useFeatureFlags 共享缓存与轮询，避免每个 flag key 各自发请求。
 * Delegates to useFeatureFlags so the cache and polling are shared
 * across all flag-key consumers.
 */
export function useFeatureFlag(flagKey: string): UseFeatureFlagReturn {
  const { flags, loading } = useFeatureFlags();
  return {
    enabled: flags[flagKey] === true,
    loading,
  };
}
