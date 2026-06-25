/**
 * useAIRecognize — AI 识别 WebSocket Hook
 *
 * 封装 WebSocket 连接、文件发送、结果接收的完整生命周期。
 * 协议：file_start(JSON) → binary(文件) → all_sent(JSON)
 * 服务端：ready → file_received → thinking → content → complete → all_complete
 */

import { useAuthStore } from '@pane/web-core';
import { useRef, useCallback, useEffect } from 'react';

import { buildFileResult, type ServerCompletePayload } from './serverResultAdapter';
import type { UploadedFileInfo, AIFileResult, AiPhase } from './types';

export interface UseAIRecognizeOptions {
  /** 全部文件处理完毕时的回调 */
  onAllComplete?: (results: AIFileResult[]) => void;
  /** 单个文件处理完毕时的回调 */
  onFileComplete?: (result: AIFileResult, index: number) => void;
  /** AI 阶段变化时的回调 */
  onPhaseChange?: (phase: AiPhase) => void;
  /** 出错时的回调 */
  onError?: (error: string) => void;
}

export interface UseAIRecognizeReturn {
  /** 启动识别：连接 WebSocket 并逐个发送文件 */
  startRecognize: (fileInfos: UploadedFileInfo[]) => void;
  /** 主动断开连接 */
  disconnect: () => void;
}

/** 从 API base URL 推导 WebSocket URL */
function deriveWsUrl(token: string, tenantId: string): string {
  const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:3005/order';
  let url: URL;

  if (apiBase.startsWith('http')) {
    url = new URL(apiBase);
  } else {
    url = new URL(apiBase, window.location.origin);
  }

  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  // 确保路径以 /ai-recognize 结尾
  url.pathname = url.pathname.replace(/\/$/, '') + '/ai-recognize';
  url.searchParams.set('token', token);
  if (tenantId) {
    url.searchParams.set('identity_tenant_id', tenantId);
  }

  return url.toString();
}

export function useAIRecognize(options: UseAIRecognizeOptions = {}): UseAIRecognizeReturn {
  const wsRef = useRef<WebSocket | null>(null);
  const optionsRef = useRef(options);
  useEffect(() => { optionsRef.current = options; });

  const disconnect = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
  }, []);

  const startRecognize = useCallback((fileInfos: UploadedFileInfo[]) => {
    // 关闭已有连接
    disconnect();

    const { accessToken, user } = useAuthStore.getState();
    if (!accessToken) {
      optionsRef.current.onError?.('未登录，请先登录');
      return;
    }

    const tenantId = (user?.tenantId as string | undefined)
      ?? (user?.membership?.tenantId as string | undefined)
      ?? '';
    const wsUrl = deriveWsUrl(accessToken, tenantId);

    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    // 文件结果收集
    const results: (AIFileResult | null)[] = new Array(fileInfos.length).fill(null);

    /** 按序逐个发送文件 */
    const sendFiles = async () => {
      for (let i = 0; i < fileInfos.length; i++) {
        const fi = fileInfos[i];

        // 发送 file_start
        ws.send(JSON.stringify({
          type: 'file_start',
          index: i,
          fileName: fi!.fileName,
          fileType: fi!.file.type,
        }));

        // 读取文件为 ArrayBuffer 并发送
        const buffer = await fi!.file.arrayBuffer();
        ws.send(buffer);

        optionsRef.current.onPhaseChange?.('uploading');
      }

      // 全部发送完毕
      ws.send(JSON.stringify({ type: 'all_sent' }));
      optionsRef.current.onPhaseChange?.('parsing');
    };

    ws.onopen = () => {
      // 等待 ready 消息后再发送文件
    };

    ws.onmessage = (event) => {
      if (typeof event.data !== 'string') return;

      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }

      const msgType = msg.type as string;

      switch (msgType) {
        case 'ready':
          // 服务端就绪，开始发送文件
          sendFiles().catch((err) => {
            optionsRef.current.onError?.(`文件发送失败: ${err.message || err}`);
          });
          break;

        case 'file_received':
          // 文件已接收确认
          break;

        case 'thinking':
          optionsRef.current.onPhaseChange?.('thinking');
          break;

        case 'content':
          optionsRef.current.onPhaseChange?.('content');
          break;

        case 'complete': {
          const payload = msg as ServerCompletePayload;
          const index = payload.index ?? 0;
          const fileInfo = fileInfos[index];

          if (fileInfo) {
            const fileResult = buildFileResult(payload, fileInfo, index);
            results[index] = fileResult;
            optionsRef.current.onFileComplete?.(fileResult, index);
          }
          break;
        }

        case 'all_complete': {
          const validResults = results.filter((r): r is AIFileResult => r !== null);
          optionsRef.current.onAllComplete?.(validResults);
          ws.close();
          wsRef.current = null;
          break;
        }

        case 'error': {
          const errorMsg = (msg.message as string) || 'AI 识别出错';
          const errorIndex = msg.index as number;
          if (errorIndex >= 0 && errorIndex < fileInfos.length) {
            // 单文件错误，标记该文件失败但继续等待其他文件
            results[errorIndex] = {
              key: `file_${Date.now()}_${errorIndex}`,
              title: `订单${errorIndex + 1}`,
              fileInfo: fileInfos[errorIndex]!,
              orders: [],
              previewHtml: null,
            };
          } else {
            // 全局错误（如认证失败）
            optionsRef.current.onError?.(errorMsg);
          }
          break;
        }
      }
    };

    ws.onerror = () => {
      optionsRef.current.onError?.('WebSocket 连接失败');
    };

    ws.onclose = (event) => {
      if (event.code !== 1000 && event.code !== 1005) {
        // 非正常关闭
        const reason = event.reason || `连接关闭 (${event.code})`;
        optionsRef.current.onError?.(reason);
      }
      wsRef.current = null;
    };
  }, [disconnect]);

  return { startRecognize, disconnect };
}
