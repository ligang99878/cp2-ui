/**
 * UI 工坊 — 订阅计费（Billing）Mock
 */
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { buildMockResponse, paginate, getUrl, isMutation, mutationSuccess, fmtDatetime, addDays } from './mock-helpers';

const PLANS = Array.from({ length: 3 }).map((_, i) => ({
  id: `plan-${i}`,
  name: ['基础版', '专业版', '企业版'][i],
  price: [299, 999, 2999][i],
  billingCycle: 'monthly',
  features: ['基础主数据', '+ OMS/WMS', '+ 全模块 + API'],
  maxUsers: [5, 20, 100][i],
  status: 'active',
}));

const SUBSCRIPTIONS = Array.from({ length: 4 }).map((_, i) => ({
  id: `sub-${i}`,
  tenantName: ['测试租户A', '演示租户B', '开发租户C', '生产租户D'][i],
  planName: PLANS[i % 3]?.name,
  status: ['active', 'active', 'trial', 'expired'][i],
  startDate: fmtDatetime(addDays(new Date(), -90 + i * 20)),
  endDate: fmtDatetime(addDays(new Date(), 180 - i * 30)),
  monthlyAmount: PLANS[i % 3]?.price,
}));

export function handleBilling(config: InternalAxiosRequestConfig<unknown>): AxiosResponse<unknown> | undefined {
  const url = getUrl(config);

  const patterns = ['/billing/', '/subscriptions', '/plans', '/tenant-subscriptions'];
  if (!patterns.some(p => url.includes(p))) return undefined;

  if (isMutation(config)) return mutationSuccess(config);

  if (url.includes('/plans')) return buildMockResponse(config, paginate(PLANS, config.params));
  if (url.includes('/subscriptions')) return buildMockResponse(config, paginate(SUBSCRIPTIONS, config.params));

  return buildMockResponse(config, paginate(SUBSCRIPTIONS, config.params));
}
