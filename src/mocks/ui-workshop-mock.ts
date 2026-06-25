/**
 * UI 工坊 — Mock 拦截器主编排器
 *
 * 当浏览器路径以 /ui-workshop 开头时，拦截所有 API 调用并返回 mock 数据。
 * 按 URL pattern 分发到各域 mock handler，未匹配的由 generic-mock 兜底。
 *
 * 启用方式：在 api-client.ts 中调用 enableUiWorkshopMock(apiClient)
 */

import type { AxiosInstance, AxiosResponse, InternalAxiosRequestConfig } from 'axios';

import { handleGeneric } from './workshop/generic-mock';
import { handleAuth } from './workshop/auth-mock';
import { handleOms } from './workshop/oms-mock';
import { handleWms } from './workshop/wms-mock';
import { handlePms } from './workshop/pms-mock';
import { handleFms } from './workshop/fms-mock';
import { handleMdm } from './workshop/mdm-mock';
import { handleIam } from './workshop/iam-mock';
import { handleProcurement } from './workshop/procurement-mock';
import { handleQm } from './workshop/qm-mock';
import { handleOa } from './workshop/oa-mock';
import { handleWorkflow } from './workshop/workflow-mock';
import { handleBilling } from './workshop/billing-mock';
import { handleRelease } from './workshop/release-mock';
import { handleBizOps } from './workshop/biz-ops-mock';

/** 各域 handler 按优先级排列（越具体的域越靠前，auth 最先） */
const domainHandlers: Array<(config: InternalAxiosRequestConfig<unknown>) => AxiosResponse<unknown> | undefined> = [
  handleAuth,
  handleQm,
  handleOa,
  handleWorkflow,
  handleBilling,
  handleRelease,
  handleBizOps,
  handleOms,
  handleProcurement,
  handleWms,
  handlePms,
  handleFms,
  handleIam,
  handleMdm,
];

function isWorkshopMode(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.pathname.startsWith('/ui-workshop');
}

export function enableUiWorkshopMock(client: AxiosInstance): void {
  if (process.env.NODE_ENV !== 'development') {
    return;
  }

  client.interceptors.request.use(async (config) => {
    if (!isWorkshopMode()) return config;

    // 按域分发
    for (const handler of domainHandlers) {
      const response = handler(config);
      if (response) {
        config.adapter = () =>
          new Promise<AxiosResponse>((resolve) => {
            setTimeout(() => resolve(response), 150);
          });
        return config;
      }
    }

    // 兜底
    const fallback = handleGeneric(config);
    config.adapter = () =>
      new Promise<AxiosResponse>((resolve) => {
        setTimeout(() => resolve(fallback), 150);
      });
    return config;
  });
}
