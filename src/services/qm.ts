/**
 * QM (Quality Management，质量管理) 服务层 - 封装 QM 域 API 调用
 *
 * 后端路由（global prefix `mdm`）：
 *   /mdm/qm/inspection-standards       — 检验标准 CRUD + 状态流转
 *   /mdm/qm/inspection-orders          — 检验单 CRUD + 状态流转
 *   /mdm/qm/inspection-results/:orderId — 检验结果查询 + 逐项填写
 *   /mdm/qm/non-conformances           — 不合格处置 CRUD + 状态流转
 *
 * 前端经 apiClient（baseURL `/mdm`）调用。
 */
import { apiClient } from '@/api-client';
import { extractApiData, extractApiList, extractPaginatedData } from '@/api/api-utils';

// ── Types（类型定义）─────────────────────────────────────────────

export interface InspectionStandardItem {
  id: string;
  tenantId: string;
  standardId: string;
  itemName: string;
  method?: string | null;
  specValue?: string | null;
  isCritical: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface InspectionStandard {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  stage: 'INCOMING' | 'IN_PROCESS' | 'FINAL';
  status: 'DRAFT' | 'ACTIVE' | 'DISCONTINUED';
  description?: string | null;
  items: InspectionStandardItem[];
  createdAt: string;
  updatedAt: string;
}

export interface InspectionOrder {
  id: string;
  tenantId: string;
  orderNo: string;
  standardId: string;
  stage: 'INCOMING' | 'IN_PROCESS' | 'FINAL';
  sourceType?: string | null;
  sourceId?: string | null;
  materialId?: string | null;
  batchNo?: string | null;
  sampleQty: number;
  inspectorId?: string | null;
  status: 'PENDING' | 'INSPECTING' | 'COMPLETED';
  overallResult?: 'PASS' | 'FAIL' | null;
  standard: { id: string; code: string; name: string };
  results: InspectionResult[];
  nonConformance?: NonConformance | null;
  createdAt: string;
  updatedAt: string;
}

export interface InspectionResult {
  id: string;
  tenantId: string;
  orderId: string;
  standardItemId: string;
  itemName: string;
  measuredValue?: string | null;
  result: 'PASS' | 'FAIL' | 'NA';
  remark?: string | null;
  inspectorId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface NonConformance {
  id: string;
  tenantId: string;
  orderId: string;
  disposal: 'RETURN' | 'REWORK' | 'SCRAP' | 'CONCESSION';
  disposalReason?: string | null;
  disposalBy?: string | null;
  correctiveAction?: string | null;
  status: 'PENDING' | 'DISPOSED' | 'CLOSED';
  order: { id: string; orderNo: string; stage: string; overallResult: string };
  createdAt: string;
  updatedAt: string;
}

// ── API 路径 ──────────────────────────────────────────────────────

const QM_API = {
  inspectionStandards: '/qm/inspection-standards',
  inspectionOrders: '/qm/inspection-orders',
  inspectionResults: '/qm/inspection-results',
  nonConformances: '/qm/non-conformances',
} as const;

// ── 检验标准 ─────────────────────────────────────────────────────

/** 获取检验标准列表（分页） */
export async function fetchInspectionStandards(params?: Record<string, unknown>): Promise<{ data: InspectionStandard[]; total: number }> {
  const res = await apiClient.get(QM_API.inspectionStandards, { params });
  return extractPaginatedData<InspectionStandard>(res);
}

/** 获取检验标准详情（含检验项目明细） */
export async function fetchInspectionStandard(id: string): Promise<InspectionStandard> {
  const res = await apiClient.get(`${QM_API.inspectionStandards}/${id}`);
  return extractApiData<InspectionStandard>(res);
}

/** 创建检验标准（含检验项目明细） */
export async function createInspectionStandard(
  data: Partial<InspectionStandard> & { items?: InspectionStandardItem[] },
): Promise<InspectionStandard> {
  const res = await apiClient.post(QM_API.inspectionStandards, data);
  return extractApiData<InspectionStandard>(res);
}

/** 更新检验标准 */
export async function updateInspectionStandard(
  id: string,
  data: Partial<InspectionStandard>,
): Promise<InspectionStandard> {
  const res = await apiClient.patch(`${QM_API.inspectionStandards}/${id}`, data);
  return extractApiData<InspectionStandard>(res);
}

/** 启用标准 DRAFT → ACTIVE */
export async function activateInspectionStandard(id: string): Promise<InspectionStandard> {
  const res = await apiClient.patch(`${QM_API.inspectionStandards}/${id}`, { action: 'activate' });
  return extractApiData<InspectionStandard>(res);
}

/** 停用标准 ACTIVE → DISCONTINUED */
export async function discontinueInspectionStandard(id: string): Promise<InspectionStandard> {
  const res = await apiClient.patch(`${QM_API.inspectionStandards}/${id}`, { action: 'discontinue' });
  return extractApiData<InspectionStandard>(res);
}

/** 删除检验标准 */
export async function deleteInspectionStandard(id: string): Promise<void> {
  await apiClient.delete(`${QM_API.inspectionStandards}/${id}`);
}

// ── 检验单 ────────────────────────────────────────────────────────

/** 获取检验单列表（分页） */
export async function fetchInspectionOrders(params?: Record<string, unknown>): Promise<{ data: InspectionOrder[]; total: number }> {
  const res = await apiClient.get(QM_API.inspectionOrders, { params });
  return extractPaginatedData<InspectionOrder>(res);
}

/** 获取检验单详情（含标准、结果、处置） */
export async function fetchInspectionOrder(id: string): Promise<InspectionOrder> {
  const res = await apiClient.get(`${QM_API.inspectionOrders}/${id}`);
  return extractApiData<InspectionOrder>(res);
}

/** 创建检验单 */
export async function createInspectionOrder(
  data: Partial<InspectionOrder>,
): Promise<InspectionOrder> {
  const res = await apiClient.post(QM_API.inspectionOrders, data);
  return extractApiData<InspectionOrder>(res);
}

/** 开始检验 PENDING → INSPECTING */
export async function startInspectionOrder(id: string): Promise<InspectionOrder> {
  const res = await apiClient.patch(`${QM_API.inspectionOrders}/${id}`, { action: 'start' });
  return extractApiData<InspectionOrder>(res);
}

/** 完成检验 INSPECTING → COMPLETED */
export async function completeInspectionOrder(id: string): Promise<InspectionOrder> {
  const res = await apiClient.patch(`${QM_API.inspectionOrders}/${id}`, { action: 'complete' });
  return extractApiData<InspectionOrder>(res);
}

/** 删除检验单（PENDING only） */
export async function deleteInspectionOrder(id: string): Promise<void> {
  await apiClient.delete(`${QM_API.inspectionOrders}/${id}`);
}

// ── 检验结果 ──────────────────────────────────────────────────────

/** 查询某个检验单的所有检验结果 */
export async function fetchInspectionResults(orderId: string): Promise<InspectionResult[]> {
  const res = await apiClient.get(`${QM_API.inspectionResults}/${orderId}`);
  return extractApiList<InspectionResult>(res);
}

/** 逐项填写检验结果 */
export async function updateInspectionResult(
  id: string,
  data: Partial<InspectionResult>,
): Promise<InspectionResult> {
  const res = await apiClient.patch(`${QM_API.inspectionResults}/${id}`, data);
  return extractApiData<InspectionResult>(res);
}

// ── 不合格处置 ────────────────────────────────────────────────────

/** 获取不合格处置列表（分页） */
export async function fetchNonConformances(params?: Record<string, unknown>): Promise<{ data: NonConformance[]; total: number }> {
  const res = await apiClient.get(QM_API.nonConformances, { params });
  return extractPaginatedData<NonConformance>(res);
}

/** 获取不合格处置详情 */
export async function fetchNonConformance(id: string): Promise<NonConformance> {
  const res = await apiClient.get(`${QM_API.nonConformances}/${id}`);
  return extractApiData<NonConformance>(res);
}

/** 创建不合格处置 */
export async function createNonConformance(
  data: Partial<NonConformance>,
): Promise<NonConformance> {
  const res = await apiClient.post(QM_API.nonConformances, data);
  return extractApiData<NonConformance>(res);
}

/** 处置 PENDING → DISPOSED */
export async function disposeNonConformance(
  id: string,
  data: Partial<NonConformance>,
): Promise<NonConformance> {
  const res = await apiClient.patch(`${QM_API.nonConformances}/${id}`, { ...data, action: 'dispose' });
  return extractApiData<NonConformance>(res);
}

/** 关闭 DISPOSED → CLOSED */
export async function closeNonConformance(id: string): Promise<NonConformance> {
  const res = await apiClient.patch(`${QM_API.nonConformances}/${id}`, { action: 'close' });
  return extractApiData<NonConformance>(res);
}
