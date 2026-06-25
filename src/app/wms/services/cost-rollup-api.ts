/**
 * 成本核算 API 封装（Cost Rollup API Service）
 *
 * 封装成本要素、成本版本、成本卷积计算相关 API 调用。
 */
import { apiClient } from '@/api-client';

// ── 枚举/常量（Enums / Constants） ─────────────────────────────────────

/** 成本要素类别（Cost Element Category） */
export type CostElementCategory = 'MATERIAL' | 'LABOR' | 'OVERHEAD' | 'SUBCONTRACTING' | 'OTHER';

/** 成本版本类型（Cost Version Type） */
export type CostVersionType = 'STANDARD' | 'ACTUAL' | 'PLANNED';

/** 成本版本状态（Cost Version Status） */
export type CostVersionStatus = 'DRAFT' | 'ACTIVE' | 'FROZEN';

// ── 成本要素相关类型（Cost Element Types） ──────────────────────────────

/** 成本要素实体（Cost Element Entity） */
export interface CostElement {
  id: string;
  code: string;
  name: string;
  category: CostElementCategory;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt?: string | null;
}

/** 创建成本要素请求体（Create Cost Element Payload） */
export interface CreateCostElementPayload {
  code: string;
  name: string;
  category: CostElementCategory;
  isActive?: boolean;
  sortOrder?: number;
}

/** 更新成本要素请求体（Update Cost Element Payload） */
export interface UpdateCostElementPayload {
  code?: string;
  name?: string;
  category?: CostElementCategory;
  isActive?: boolean;
  sortOrder?: number;
}

// ── 成本版本相关类型（Cost Version Types） ──────────────────────────────

/** 成本版本实体（Cost Version Entity） */
export interface CostVersion {
  id: string;
  code: string;
  name: string;
  type: CostVersionType;
  status: CostVersionStatus;
  effectiveFrom: string;
  effectiveTo?: string | null;
  description?: string | null;
  createdAt: string;
  updatedAt?: string | null;
}

/** 创建成本版本请求体（Create Cost Version Payload） */
export interface CreateCostVersionPayload {
  code: string;
  name: string;
  type: CostVersionType;
  effectiveFrom: string;
  effectiveTo?: string;
  description?: string;
}

// ── 成本卷积相关类型（Cost Rollup Types） ──────────────────────────────

/** 触发成本卷积请求体（Trigger Cost Rollup Payload） */
export interface TriggerRollupPayload {
  versionId: string;
  itemId?: string;
  bomId?: string;
}

/** 成本快照实体（Cost Snapshot Entity） */
export interface CostSnapshot {
  id: string;
  versionId: string;
  itemCode: string;
  totalCost: number;
  materialCost: number;
  laborCost: number;
  overheadCost: number;
  subcontractCost: number;
  otherCost: number;
  unitCost: number;
  calculatedAt: string;
}

/** 快照查询参数（Snapshot Query Params） */
export interface SnapshotQueryParams {
  versionId?: string;
  page?: number;
  pageSize?: number;
}

// ── 成本要素 API（Cost Element API） ───────────────────────────────────

/** 获取成本要素列表（fetch cost elements） */
export async function fetchCostElements(): Promise<CostElement[]> {
  const response = await apiClient.get('/wms/pricing/cost-rollup/cost-elements');
  return response.data;
}

/** 创建成本要素（create cost element） */
export async function createCostElement(payload: CreateCostElementPayload): Promise<CostElement> {
  const response = await apiClient.post('/wms/pricing/cost-rollup/cost-elements', payload);
  return response.data;
}

/** 更新成本要素（update cost element） */
export async function updateCostElement(id: string, payload: UpdateCostElementPayload): Promise<CostElement> {
  const response = await apiClient.put(`/wms/pricing/cost-rollup/cost-elements/${id}`, payload);
  return response.data;
}

// ── 成本版本 API（Cost Version API） ───────────────────────────────────

/** 获取成本版本列表（fetch cost versions） */
export async function fetchCostVersions(): Promise<CostVersion[]> {
  const response = await apiClient.get('/wms/pricing/cost-rollup/cost-versions');
  return response.data;
}

/** 创建成本版本（create cost version） */
export async function createCostVersion(payload: CreateCostVersionPayload): Promise<CostVersion> {
  const response = await apiClient.post('/wms/pricing/cost-rollup/cost-versions', payload);
  return response.data;
}

/** 激活成本版本（activate cost version） */
export async function activateCostVersion(id: string): Promise<CostVersion> {
  const response = await apiClient.post(`/wms/pricing/cost-rollup/cost-versions/${id}/activate`);
  return response.data;
}

/** 冻结成本版本（freeze cost version） */
export async function freezeCostVersion(id: string): Promise<CostVersion> {
  const response = await apiClient.post(`/wms/pricing/cost-rollup/cost-versions/${id}/freeze`);
  return response.data;
}

// ── 成本卷积 API（Cost Rollup API） ───────────────────────────────────

/** 触发成本卷积计算（trigger cost rollup calculation） */
export async function triggerCostRollup(payload: TriggerRollupPayload): Promise<{ message: string }> {
  const response = await apiClient.post('/wms/pricing/cost-rollup/rollup', payload);
  return response.data;
}

/** 查询成本快照结果（fetch cost snapshots） */
export async function fetchCostSnapshots(params?: SnapshotQueryParams): Promise<CostSnapshot[]> {
  const response = await apiClient.get('/wms/pricing/cost-rollup/snapshots', { params });
  return response.data;
}
