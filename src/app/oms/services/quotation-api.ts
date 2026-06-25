/**
 * 报价单 API 封装（Quotation API Service）
 */
import { apiClient } from '@/api-client';

// ── 类型定义 ──────────────────────────────────────────────────────

export type QuotationStatus = 'DRAFT' | 'PENDING_APPROVAL' | 'CONFIRMED' | 'EXECUTED' | 'REJECTED';

export interface QuotationLine {
  id: string;
  quotationId: string;
  targetType: string;
  targetId: string;
  targetCode: string;
  targetName: string;
  pricingMethod: string;
  unitPrice: number;
  unit: string;
  discountRate?: number | null;
  minQty?: number | null;
  maxQty?: number | null;
  remark?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Quotation {
  id: string;
  tenantCode: string;
  code: string;
  customerId: string;
  customerName: string;
  title?: string | null;
  status: QuotationStatus;
  effectiveFrom: string;
  effectiveTo: string;
  description?: string | null;
  submittedAt?: string | null;
  submittedBy?: string | null;
  approvedAt?: string | null;
  approvedBy?: string | null;
  rejectedAt?: string | null;
  rejectedBy?: string | null;
  rejectReason?: string | null;
  executedAt?: string | null;
  executedBy?: string | null;
  agreementId?: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy?: string | null;
  lines: QuotationLine[];
}

export interface CreateQuotationLineInput {
  targetType: string;
  targetId: string;
  targetCode: string;
  targetName: string;
  pricingMethod: string;
  unitPrice: number;
  unit: string;
  discountRate?: number;
  minQty?: number;
  maxQty?: number;
  remark?: string;
}

export interface CreateQuotationInput {
  customerId: string;
  customerName: string;
  title?: string;
  effectiveFrom: string;
  effectiveTo: string;
  description?: string;
  lines: CreateQuotationLineInput[];
}

export interface UpdateQuotationInput {
  title?: string;
  customerId?: string;
  customerName?: string;
  effectiveFrom?: string;
  effectiveTo?: string;
  description?: string;
  lines?: CreateQuotationLineInput[];
}

export interface QuotationListResult {
  data: Quotation[];
  total: number;
  page: number;
  pageSize: number;
}

// ── API 函数 ──────────────────────────────────────────────────────

const BASE = '/pricing/quotations';

/** 查询报价单列表 */
export async function fetchQuotations(params?: {
  status?: string;
  customerId?: string;
  keyword?: string;
  page?: number;
  pageSize?: number;
}): Promise<QuotationListResult> {
  const res = await apiClient.get(BASE, { params });
  return res.data;
}

/** 获取报价单详情 */
export async function fetchQuotation(id: string): Promise<Quotation> {
  const res = await apiClient.get(`${BASE}/${id}`);
  return res.data;
}

/** 创建报价单 */
export async function createQuotation(data: CreateQuotationInput): Promise<Quotation> {
  const res = await apiClient.post(BASE, data);
  return res.data;
}

/** 更新报价单（仅 DRAFT） */
export async function updateQuotation(id: string, data: UpdateQuotationInput): Promise<Quotation> {
  const res = await apiClient.put(`${BASE}/${id}`, data);
  return res.data;
}

/** 删除报价单（仅 DRAFT） */
export async function deleteQuotation(id: string): Promise<void> {
  await apiClient.delete(`${BASE}/${id}`);
}

/** 提交审批 */
export async function submitQuotation(id: string): Promise<Quotation> {
  const res = await apiClient.post(`${BASE}/${id}/submit`);
  return res.data;
}

/** 审批通过 */
export async function approveQuotation(id: string): Promise<Quotation> {
  const res = await apiClient.post(`${BASE}/${id}/approve`);
  return res.data;
}

/** 审批驳回 */
export async function rejectQuotation(id: string, reason: string): Promise<Quotation> {
  const res = await apiClient.post(`${BASE}/${id}/reject`, { reason });
  return res.data;
}

/** 执行报价单（生成协议价） */
export async function executeQuotation(id: string): Promise<Quotation> {
  const res = await apiClient.post(`${BASE}/${id}/execute`);
  return res.data;
}
