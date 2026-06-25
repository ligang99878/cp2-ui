import { QueryClient, QueryCache, MutationCache } from '@tanstack/react-query';
import { emitEntityChange } from './entity-change-bus';

type MutationErrorHandler = (error: Error, context: { method?: string }) => void;

/** 模块级回调——由 UI 层（QueryProvider）注入 antd message 实例 */
let _onMutationError: MutationErrorHandler | null = null;

export function setMutationErrorHandler(handler: MutationErrorHandler | null) {
  _onMutationError = handler;
}

/** 从后端结构化错误中提取可读消息 */
function extractErrorMessage(error: Error & { status?: number; data?: { error?: { message?: string; code?: string } }; isNetworkError?: boolean }): string {
  // 后端 HttpExceptionFilter 返回 { error: { code, message, details? } }
  if (error.data?.error?.message) return error.data.error.message;
  // 网络错误
  if (error.isNetworkError) return '网络连接失败，请检查网络后重试';
  // 兜底
  return error.message || '操作失败，请稍后重试';
}

export function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // 5xx 和网络错误冒泡给 Error Boundary
        throwOnError: (error: Error & { status?: number; isNetworkError?: boolean }) => {
          return (error?.status !== undefined && error.status >= 500) || error?.isNetworkError === true;
        },

        // 智能重试策略
        retry: (failureCount: number, error: Error & { status?: number; isNetworkError?: boolean; name?: string }) => {
          // 4xx 客户端错误：不重试
          if (error?.status !== undefined && error.status < 500) return false;
          // 5xx 服务器错误：重试 3 次
          if (error?.status !== undefined && error.status >= 500) return failureCount < 3;
          // 网络错误（CORS、超时等）：重试 3 次
          if (error?.isNetworkError) return failureCount < 3;
          // 数据验证错误：不重试
          if (error?.name === 'ApiValidationError') return false;
          return false;
        },
        retryDelay: (attemptIndex: number) => Math.min(1000 * 2 ** attemptIndex, 30000),

        // 缓存优化 — 制造业主数据变化不频繁
        staleTime: 60 * 1000,       // 60 秒后过期
        gcTime: 5 * 60 * 1000,      // 5 分钟垃圾回收
        refetchOnWindowFocus: false,
      },
    },
    queryCache: new QueryCache({
      onError: (error: unknown, query) => {
        // 仅在 background update 失败时显示通知（有旧数据的情况）
        if (query.state.data !== undefined) {
          const errorMsg = error instanceof Error ? error.message : 'Unknown error';
          console.warn(`[QueryCache] Background update failed for ${String(query.queryKey)}:`, errorMsg);
        }
        
        // 统一错误日志（未来接入 Sentry）
        // 仅 5xx / 网络错误使用 console.error（会触发 Next.js 开发模式 error overlay）
        // 4xx 客户端错误使用 console.warn（不触发 overlay，属于业务层预期内失败）
        
        // 防御性处理：确保 error 是有效的 Error 对象
        // 某些极端情况（CORS、网络完全断开）可能导致 error 为空对象 {}
        let errorObj: Error & {
          status?: number;
          isNetworkError?: boolean;
          code?: string;
          data?: unknown;
        };
        
        if (error instanceof Error) {
          errorObj = error as Error & {
            status?: number;
            isNetworkError?: boolean;
            code?: string;
            data?: unknown;
          };
        } else {
          // error 不是 Error 实例，构建一个兜底的 Error 对象
          errorObj = new Error('Unknown network error') as Error & {
            status?: number;
            isNetworkError?: boolean;
            code?: string;
            data?: unknown;
          };
          errorObj.isNetworkError = true;
        }
        
        // 确保 message 始终有意义
        const errorMessage = errorObj.message || 'Unknown error';
        
        const logPayload = {
          queryKey: query.queryKey,
          error: errorMessage,
          status: errorObj.status,
          isNetworkError: errorObj.isNetworkError,
          code: errorObj.code,
          data: errorObj.data,
        };
        
        const status = errorObj.status;
        // 使用 JSON.stringify 确保 Next.js error overlay 能正确显示（Error 实例的 enumerable 属性为空，直接传对象会显示 {}）
        const serializedPayload = JSON.stringify(logPayload, null, 0);
        if ((status !== undefined && status >= 500) || errorObj.isNetworkError) {
          console.error(`[QueryCache] Query error: ${serializedPayload}`);
        } else {
          console.warn(`[QueryCache] Query failed: ${serializedPayload}`);
        }
      },
    }),
    mutationCache: new MutationCache({
      onSuccess: (_data, _variables, _context, mutation) => {
        // Auto-emit entity change event when mutation includes meta with entityType
        const meta = mutation.options.meta as
          | { entityType?: string; action?: string; entityId?: string }
          | undefined;
        if (meta?.entityType) {
          emitEntityChange({
            entityType: meta.entityType,
            action: meta.action || 'updated',
            entityId: meta.entityId,
          });
        }
      },
      onError: (error, _variables, _context, mutation) => {
        const typedError = error as Error & { status?: number; data?: { error?: { message?: string; code?: string } }; isNetworkError?: boolean };
        const msg = extractErrorMessage(typedError);
        // 如果 mutation 自身配置了 onError，不再重复弹框
        if (mutation.options.onError) return;
        _onMutationError?.(error, { method: mutation.options.mutationKey?.[0] as string });
        console.error('[MutationCache] Mutation error:', msg, typedError.status);
      },
    }),
  });
}

let browserQueryClient: QueryClient | undefined;

export function getQueryClient() {
  if (typeof window === 'undefined') {
    return makeQueryClient();
  }
  if (!browserQueryClient) {
    browserQueryClient = makeQueryClient();
  }
  return browserQueryClient;
}
