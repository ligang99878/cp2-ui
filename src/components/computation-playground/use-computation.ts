import { useTenantCode } from '@pane/web-core';
import { useQuery, useMutation } from '@tanstack/react-query';

import { apiClient } from '@/api-client';

// ── 类型定义 ─────────────────────────────────────────────────

export interface BomListItem {
  id: string;
  code: string;
  name: string;
  bomType: string;
  itemCode: string;
  itemName: string;
  isPreferred: boolean;
}

export interface CharItem {
  code: string;
  name: string;
  dataType: string;
  role: string;
  inputMode: string;
  value: unknown;
  sortOrder: number;
  unit: { id: string; code: string; name: string } | null;
  options: Array<{ id: string; valueCode: string; valueDisplay: string; sortOrder: number }>;
  minValue: number | null;
  maxValue: number | null;
  precision: number | null;
  pattern: string | null;
  maxLength: number | null;
  derivedFormula: string | null;
  dependsOnCodes: string[];
  formulaDescription: string | null;
  visibilityRule: string | null;
}

export interface BomTenantContext {
  bom: { id: string; code: string; name: string; bomType: string };
  item: { id: string; code: string; standardName: string } | null;
  characteristics: { fixed: CharItem[]; variant: CharItem[] };
  steps: Array<{
    id: string;
    stepNo: number;
    stepType: string;
    isOptional: boolean;
    operation: { id: string; code: string; name: string } | null;
    candidateOperations: Array<{ id: string; code: string; name: string; isDefault: boolean }>;
    materials: Array<{
      id: string;
      lineNumber: number;
      lineType: string;
      source: {
        item: { id: string; code: string; standardName: string } | null;
        category: { id: string; code: string; name: string } | null;
      };
      quantity: { baseQty: number; formula: string | null; variables: Record<string, unknown>; scrapRate: number };
      isOptional: boolean;
    }>;
  }>;
}

export interface EvaluateResponse {
  computedValues: Record<string, { value: number | string; formula?: string; description?: string }>;
  fieldConstraints: Array<{ field: string; action: string; value?: unknown }>;
  warnings: string[];
  evaluationOrder: Array<{ code: string; phase: string }>;
  meta: { evaluatedAt: string; formulaCount: number; ruleCount: number; durationMs: number };
}

export interface ComputeResponse {
  summary: {
    productCode: string;
    productName: string;
    orderQuantity: number;
    totalMaterialLines: number;
    totalProcessSteps: number;
    configurationHash: string;
  };
  bomDetail: Array<{
    bomLineId: string;
    lineNumber: number;
    stepNo: number;
    segment: string | null;
    material: { code: string; name: string; specification: string | null };
    unit: { code: string; name: string } | null;
    quantity: {
      baseQty: number;
      scrapRate: number;
      netQty: number;
      totalQty: number;
      formula: string | null;
      variables: Record<string, number | string>;
    };
    isKeyComponent: boolean;
    remark: string | null;
  }>;
  processRoute: Array<{
    bomStepId: string;
    stepNo: number;
    operation: { code: string; name: string };
    parameters: Array<{ code: string; name: string; value: unknown }>;
    materialLineIds: string[];
  }>;
  validation: {
    valid: boolean;
    errors: Array<{ field: string; message: string }>;
    warnings: string[];
  };
  meta: { computedAt: string; durationMs: number; bomId: string; bomCode: string };
}

// ── Hooks ─────────────────────────────────────────────────────

/** 获取 BOM 列表（用于选择器） */
export function useBomListQuery() {
  return useQuery<BomListItem[]>({
    queryKey: ['computation-playground-boms'],
    queryFn: async () => {
      const res = await apiClient.get('/api/boms', { params: { all: true } });
      const list = res.data?.data ?? [];
      return list.map((b: Record<string, unknown>) => ({
        id: b.id as string,
        code: b.code as string,
        name: b.name as string,
        bomType: b.bomType as string,
        itemCode: b.itemCode as string,
        itemName: b.itemName as string,
        isPreferred: b.isPreferred as boolean,
      }));
    },
    staleTime: 60_000,
  });
}

/** 获取 BOM 租户上下文（特征 + 步骤 + 物料） */
export function useBomTenantContextQuery(bomId: string | null) {
  const tenantCode = useTenantCode();
  return useQuery<BomTenantContext>({
    queryKey: ['computation-playground-context', bomId, tenantCode],
    queryFn: async () => {
      const res = await apiClient.get(`/api/boms/${bomId}/tenant-context`, {
        params: { tenantCode: tenantCode ?? '' },
      });
      return res.data;
    },
    enabled: !!bomId,
    staleTime: 0,
  });
}

/** Layer 2 公式求值 */
export function useEvaluateMutation() {
  return useMutation<EvaluateResponse, Error, { bomId: string; fieldValues: Record<string, unknown>; tenantCode?: string }>({
    mutationFn: async (params) => {
      const res = await apiClient.post('/external/v1/computation/evaluate', {
        bomId: params.bomId,
        fieldValues: params.fieldValues,
        ...(params.tenantCode ? { tenantCode: params.tenantCode } : {}),
      });
      return res.data;
    },
  });
}

/** Layer 3 完整计算 */
export function useComputeMutation() {
  return useMutation<ComputeResponse, Error, {
    bomId: string;
    fieldValues: Record<string, unknown>;
    orderQuantity?: number;
    tenantCode?: string;
    stepSelections?: Record<string, string>;
    lineSelections?: Record<string, string>;
    optionalSteps?: Record<string, boolean>;
    optionalLines?: Record<string, boolean>;
  }>({
    mutationFn: async (params) => {
      const res = await apiClient.post('/external/v1/computation/compute', {
        bomId: params.bomId,
        fieldValues: params.fieldValues,
        orderQuantity: params.orderQuantity ?? 1,
        ...(params.tenantCode ? { tenantCode: params.tenantCode } : {}),
        ...(params.stepSelections ? { stepSelections: params.stepSelections } : {}),
        ...(params.lineSelections ? { lineSelections: params.lineSelections } : {}),
        ...(params.optionalSteps ? { optionalSteps: params.optionalSteps } : {}),
        ...(params.optionalLines ? { optionalLines: params.optionalLines } : {}),
      });
      return res.data;
    },
  });
}
