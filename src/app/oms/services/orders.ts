/**
 * 订单服务层 - 封装订单相关 API 调用
 */
import { apiClient } from '@/api-client';

/** 获取订单详情 */
export async function fetchOrderDetail(id: string) {
  const response = await apiClient.get(`/api/sales-orders/${id}`);
  return response.data;
}

/** 入账流水记录（退款弹框用） */
export interface PaymentEntry {
  type: string;   // 已收类型中文：定金、进度款
  method: string; // 付款方式 code：SAVINGS、CREDIT、OFFLINE、DEPOSIT_OFFSET
  amount: number;
}

/** 获取订单入账流水记录 */
export async function fetchPaymentEntries(orderId: string): Promise<PaymentEntry[]> {
  try {
    const response = await apiClient.get(`/api/sales-orders/${orderId}/payment-entries`);
    return response.data?.entries ?? [];
  } catch (error: unknown) {
    let respStatus: number | undefined;
    let errMsg: string | undefined;
    if (error && typeof error === 'object') {
      if ('response' in error) {
        const r = error.response;
        if (r && typeof r === 'object' && 'status' in r) respStatus = typeof r.status === 'number' ? r.status : undefined;
      }
      if ('message' in error && typeof error.message === 'string') errMsg = error.message;
    }
    console.warn('[OMS] fetchPaymentEntries 失败:', respStatus, errMsg);
    return [];
  }
}

/** 单笔退款请求载荷（对应后端 RefundDto） */
export interface RefundPayload {
  amount: number;
  refund_method: 'SAVINGS' | 'CREDIT' | 'OFFLINE';
  refund_type: 'DEPOSIT' | 'PROGRESS';
  remark?: string;
  attachment_ids?: string[];
  /** 原始支付方式对应的 deductAccount：SAVINGS / CREDIT / DEPOSIT，空字符串表示其他 */
  source_deduct_account?: string;
}

/** 单笔退款结果 */
export interface RefundResult {
  orderId: string;
  success: boolean;
  error?: string;
}

/** 提交单笔退款 */
export async function submitRefund(orderId: string, payload: RefundPayload): Promise<void> {
  await apiClient.post(`/api/sales-orders/${orderId}/refund`, payload);
}
