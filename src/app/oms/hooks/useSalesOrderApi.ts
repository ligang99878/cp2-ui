/**
 * 订单创建/编辑相关 API Hooks
 *
 * 将 CreateOrderPage 内直接调用的 apiClient 封装为符合
 * `@mdm/no-direct-api-in-component` + `require-query-hook-pattern` 规则的服务 Hook。
 *
 * 返回 AxiosResponse 以保持与原组件代码相同的解构语义（`{ data }`），最小化调用方改动。
 */
import { useCallback } from 'react';

import { apiClient as orderApi } from '@/api-client';

/**
 * 获取订单配置（含 custom_product_fields / order_type_list 等）
 * 对应：GET `/sales-orders/settings`
 */
export function useSalesOrderSettingsQuery() {
  return useCallback(() => orderApi.get('/sales-orders/settings'), []);
}

/**
 * 获取订单详情（编辑模式）
 * 对应：GET `/sales-orders/:id`
 */
export function useSalesOrderDetailQuery() {
  return useCallback((id: string) => orderApi.get(`/sales-orders/${id}`), []);
}

/**
 * 保存或提交订单（含明细行）
 * 对应：
 *  - 新建：POST `/sales-orders/create-with-items`
 *  - 编辑：PUT  `/sales-orders/:id/with-items`
 */
export function useSaveSalesOrderMutation() {
  return useCallback((payload: unknown, editId?: string) => {
    return editId
      ? orderApi.put(`/sales-orders/${editId}/with-items`, payload)
      : orderApi.post('/sales-orders/create-with-items', payload);
  }, []);
}
