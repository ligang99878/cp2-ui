/**
 * 璁㈠崟鏈嶅姟灞?- 灏佽璁㈠崟鐩稿叧 API 璋冪敤
 */
import { MDG_API } from '@pane/shared';

import { apiClient } from '@/api-client';
import type { CustomProductFieldDef } from '@/types/create-order.types';

/** 鑾峰彇璁㈠崟璇︽儏 */
export async function fetchOrderDetail(id: string) {
  const response = await apiClient.get(`/api/sales-orders/${id}`);
  return response.data;
}

/** 鑾峰彇璁㈠崟绫诲瀷璁剧疆 */
export async function fetchOrderSettings(): Promise<Record<string, string>> {
  try {
    const { data } = await apiClient.get('/sales-orders/settings');
    const otl = data?.items?.find((s: Record<string, unknown>) => s.setting_key === 'order_type_list');
    if (otl?.setting_value?.types) {
      const map: Record<string, string> = {};
      (otl.setting_value.types as Array<{ value: string; label: string }>).forEach((t) => {
        map[t.value] = t.label;
      });
      return map;
    }
  } catch {
    /* 闈欓粯闄嶇骇 */
  }
  return {};
}

/** 璁㈠崟鍒涘缓璁剧疆锛堝惈鑷畾涔変骇鍝佹墿灞曞瓧娈?+ 璁㈠崟绫诲瀷閫夐」锛?*/
export interface OrderCreateSettings {
  customFieldDefs: CustomProductFieldDef[];
  orderTypeOptions: Array<{ value: string; label: string }>;
}

export async function fetchOrderCreateSettings(): Promise<OrderCreateSettings> {
  try {
    const { data } = await apiClient.get('/sales-orders/settings');
    const items = data?.items as Array<Record<string, unknown>> | undefined;
    const cpf = items?.find((s) => s.setting_key === 'custom_product_fields');
    const otl = items?.find((s) => s.setting_key === 'order_type_list');
    const cpfValue = cpf?.setting_value as Record<string, unknown> | undefined;
    const customFieldDefs: CustomProductFieldDef[] =
      cpfValue?.enabled && Array.isArray(cpfValue.fields)
        ? (cpfValue.fields as Array<Record<string, unknown>>)
            .filter((f) => f.enabled !== false)
            .map((f) => ({
              name: f.name as string,
              type: f.type as CustomProductFieldDef['type'],
              required: f.required as boolean,
              unit: (f.unit as string | null | undefined) ?? null,
              options: (f.options as string[] | null | undefined) ?? null,
            }))
        : [];
    const otlValue = otl?.setting_value as Record<string, unknown> | undefined;
    const orderTypeOptions =
      otlValue?.types
        ? (otlValue.types as Array<{ value: string; label: string; enabled?: boolean }>)
            .filter((t) => t.enabled !== false)
            .map((t) => ({ value: t.value, label: t.label }))
        : [];
    return { customFieldDefs, orderTypeOptions };
  } catch {
    return { customFieldDefs: [], orderTypeOptions: [] };
  }
}

/** 鍒犻櫎璁㈠崟 */
export async function deleteOrder(id: string): Promise<void> {
  await apiClient.delete(`/sales-orders/${id}`);
}

/** 鑾峰彇璁㈠崟鏁版嵁鐢ㄤ簬澶嶅埗 */
export async function fetchOrderForCopy(id: string): Promise<Record<string, unknown>> {
  const res = await apiClient.get(`/sales-orders/${id}`);
  return (res.data?.data ?? res.data) as Record<string, unknown>;
}

/** 鍒涘缓璁㈠崟锛堝惈鏄庣粏锛?*/
export async function createOrderWithItems(payload: unknown): Promise<{ id: string; order_no: string }> {
  const { data } = await apiClient.post('/sales-orders/create-with-items', payload);
  return data?.data ?? data;
}

/** 鏇存柊璁㈠崟锛堝惈鏄庣粏锛?*/
export async function updateOrderWithItems(editId: string, payload: unknown): Promise<{ id: string; order_no: string }> {
  const { data } = await apiClient.put(`/sales-orders/${editId}/with-items`, payload);
  return data?.data ?? data;
}

/** 鍏ヨ处娴佹按璁板綍锛堥€€娆惧脊妗嗙敤锛?*/
export interface PaymentEntry {
  type: string;   // 宸叉敹绫诲瀷涓枃锛氬畾閲戙€佽繘搴︽
  method: string; // 浠樻鏂瑰紡 code锛歋AVINGS銆丆REDIT銆丱FFLINE銆丏EPOSIT_OFFSET
  amount: number;
}

/** 鑾峰彇璁㈠崟鍏ヨ处娴佹按璁板綍 */
export async function fetchPaymentEntries(orderId: string): Promise<PaymentEntry[]> {
  try {
    const response = await apiClient.get(MDG_API.salesOrders.paymentEntries(orderId));
    return response.data?.entries ?? [];
  } catch {
    return [];
  }
}

/** 鍗曠瑪閫€娆捐姹傝浇鑽凤紙瀵瑰簲鍚庣 RefundDto锛?*/
export interface RefundPayload {
  amount: number;
  refund_method: 'SAVINGS' | 'CREDIT' | 'OFFLINE';
  refund_type: 'DEPOSIT' | 'PROGRESS';
  remark?: string;
  attachment_ids?: string[];
  /** 鍘熷鏀粯鏂瑰紡瀵瑰簲鐨?deductAccount锛歋AVINGS / CREDIT / DEPOSIT锛岀┖瀛楃涓茶〃绀哄叾浠?*/
  source_deduct_account?: string;
}

/** 鍗曠瑪閫€娆剧粨鏋?*/
export interface RefundResult {
  orderId: string;
  success: boolean;
  error?: string;
}

/** 提交单笔退款 */
export async function submitRefund(orderId: string, payload: RefundPayload): Promise<void> {
  await apiClient.post(MDG_API.salesOrders.refund(orderId), payload);
}

/** 获取订单可用操作 */
export async function fetchOrderAvailableActions(orderId: string): Promise<Record<string, unknown>> {
  try {
    const res = await apiClient.get(MDG_API.salesOrders.availableActions(orderId));
    return (res.data as Record<string, unknown>) ?? {};
  } catch {
    return {};
  }
}

/** 获取订单类型映射表（从 settings API 中解析） */
export async function fetchOrderTypeMap(): Promise<Record<string, string>> {
  try {
    const { data } = await apiClient.get(MDG_API.salesOrders.settings());
    const otl = (data?.items as Array<Record<string, unknown>> | undefined)?.find(
      (s) => s.setting_key === 'order_type_list',
    );
    const otlValue = otl?.setting_value as Record<string, unknown> | undefined;
    if (otlValue?.types) {
      const map: Record<string, string> = {};
      interface SettingValueType { value: string; label: string }
      (otlValue.types as SettingValueType[]).forEach((t) => { map[t.value] = t.label; });
      return map;
    }
  } catch { /* 静默降级 */ }
  return {};
}

/** 执行订单状态转换 */
export async function executeOrderTransition(
  orderId: string,
  endpoint: string,
  body?: Record<string, unknown>,
): Promise<void> {
  await apiClient.post(MDG_API.salesOrders.transition(orderId, endpoint), body ?? {});
}

/** 获取订单收款信息（账户余额） */
export async function fetchOrderPaymentInfo(orderId: string): Promise<{
  savings_balance: number;
  credit_balance: number;
  deposit_balance: number;
  payment_type?: string;
}> {
  const response = await apiClient.get(MDG_API.salesOrders.paymentInfo(orderId));
  return response.data;
}

/** 提交收款记录 */
export async function submitPaymentIn(
  orderId: string,
  payload: {
    amount: number;
    payment_method: string;
    remark?: string;
    entry_type: string;
    attachment_ids?: string[];
  },
): Promise<void> {
  await apiClient.post(MDG_API.salesOrders.paymentIn(orderId), payload);
}

/** 上传文件，返回文件 ID */
export async function uploadFile(file: File): Promise<string> {
  const formData = new FormData();
  formData.append('file', file);
  const response = await apiClient.post<{ id: string }>('/files/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data.id;
}

/** 获取文件下载链接 */
export async function getFileDownloadUrl(fileId: string): Promise<string> {
  const response = await apiClient.get<{ url: string }>(`/files/${fileId}/download`);
  return response.data.url;
}

/** 获取外包订单 BOM 树（含生产参数） */
export async function fetchOutsourceOrderBomTree(
  bomId: string,
): Promise<{ productionParams?: { code: string; name: string; value: unknown; unit?: string }[] }> {
  const res = await apiClient.get(MDG_API.outsourceOrders.bomTree(bomId));
  return res.data as { productionParams?: { code: string; name: string; value: unknown; unit?: string }[] };
}
