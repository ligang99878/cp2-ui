/**
 * UI 工坊 — 发布运维（Release Ops）Mock
 */
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { buildMockResponse, paginate, getUrl, isMutation, mutationSuccess, fmtDatetime, addDays } from './mock-helpers';

const DEPLOYMENTS = Array.from({ length: 5 }).map((_, i) => ({
  id: `dep-${i}`,
  version: `v1.${i}.${i * 2}`,
  environment: ['production', 'staging', 'production', 'staging', 'production'][i],
  status: ['success', 'success', 'failed', 'success', 'rolled_back'][i],
  strategy: ['canary', 'blue-green', 'canary', 'rolling', 'canary'][i],
  deployedBy: 'CI/CD',
  startedAt: fmtDatetime(addDays(new Date(), -20 + i * 4)),
  completedAt: fmtDatetime(addDays(new Date(), -20 + i * 4)),
}));

const FEATURE_FLAGS = Array.from({ length: 4 }).map((_, i) => ({
  id: `ff-${i}`,
  name: ['新订单界面', '智能排程V2', '批量导入', 'AI下单'][i],
  key: ['new-order-ui', 'smart-scheduling-v2', 'batch-import', 'ai-order'][i],
  status: ['enabled', 'disabled', 'enabled', 'experiment'][i],
  rolloutPercentage: [100, 0, 50, 10][i],
  createdAt: fmtDatetime(addDays(new Date(), -30 + i * 5)),
}));

export function handleRelease(config: InternalAxiosRequestConfig<unknown>): AxiosResponse<unknown> | undefined {
  const url = getUrl(config);

  const patterns = ['/release', '/deployments', '/feature-flags', '/canary'];
  if (!patterns.some(p => url.includes(p))) return undefined;

  if (isMutation(config)) return mutationSuccess(config);

  if (url.includes('/feature-flags')) return buildMockResponse(config, paginate(FEATURE_FLAGS, config.params));
  if (url.includes('/deployments') || url.includes('/canary')) return buildMockResponse(config, paginate(DEPLOYMENTS, config.params));

  return buildMockResponse(config, paginate(DEPLOYMENTS, config.params));
}
