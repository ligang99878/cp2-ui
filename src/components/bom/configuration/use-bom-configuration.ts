/**
 * useBomConfiguration — BOM 配置状态管理 Hook
 *
 * 职责：
 * - 管理物料行选择（selections）和工序选择（stepSelections）
 * - 管理产品参数值（productParams）
 * - 自动填充默认值（isDefault 候选项 / defaultValue 特征值）
 * - 输出完整配置对象（BomConfigOutput）供订单提交使用
 */

import { useState, useMemo, useCallback } from 'react';

import type {
  BomTenantContextResponse,
  BomConfigOutput,
  CharacteristicItem,
} from './types';

interface UseBomConfigurationReturn {
  /** 物料行选择状态 { lineId: materialId } */
  selections: Record<string, string>;
  /** 工序步骤选择状态 { stepId: operationId } */
  stepSelections: Record<string, string>;
  /** 产品参数值 { characteristicCode: value } */
  productParams: Record<string, number | string>;
  /** 完整配置输出（供订单提交） */
  configOutput: BomConfigOutput;
  /** 设置物料行选择 */
  setSelection: (lineId: string, materialId: string) => void;
  /** 设置工序步骤选择 */
  setStepSelection: (stepId: string, operationId: string) => void;
  /** 设置产品参数值 */
  setProductParam: (code: string, value: number | string) => void;
}

/**
 * 从特征定义中提取默认值
 */
function buildDefaultParams(
  characteristics: BomTenantContextResponse['characteristics'],
): Record<string, number | string> {
  const params: Record<string, number | string> = {};
  const allChars = [...characteristics.fixed, ...characteristics.variant];

  for (const char of allChars) {
    if (char.defaultValue != null && char.defaultValue !== '') {
      if (typeof char.defaultValue === 'number' || typeof char.defaultValue === 'string') {
        params[char.code] = char.defaultValue;
      }
    }
  }

  return params;
}

/**
 * 从步骤中提取默认物料选择（isDefault=true 的候选项）
 */
function buildDefaultSelections(
  steps: BomTenantContextResponse['steps'],
): Record<string, string> {
  const selections: Record<string, string> = {};

  for (const step of steps) {
    for (const line of step.lines) {
      const candidates = line.candidateItems ?? [];
      // 唯一候选 → 自动选中
      if (candidates.length === 1) {
        selections[line.id] = candidates[0]!.id;
      } else {
        // 寻找 isDefault=true 的候选
        const defaultItem = candidates.find((c) => c.isDefault);
        if (defaultItem) {
          selections[line.id] = defaultItem.id;
        }
      }
    }
  }

  return selections;
}

/**
 * 从步骤中提取默认工序选择
 */
function buildDefaultStepSelections(
  steps: BomTenantContextResponse['steps'],
): Record<string, string> {
  const stepSelections: Record<string, string> = {};

  for (const step of steps) {
    const candidates = step.candidateOperations ?? [];
    // 已确定工序
    if (step.operation) {
      stepSelections[step.id] = step.operation.id;
    } else if (candidates.length === 1) {
      stepSelections[step.id] = candidates[0]!.id;
    } else {
      const defaultOp = candidates.find((c) => c.isDefault);
      if (defaultOp) {
        stepSelections[step.id] = defaultOp.id;
      }
    }
  }

  return stepSelections;
}

export function useBomConfiguration(
  tenantContext: BomTenantContextResponse,
): UseBomConfigurationReturn {
  // React 推荐模式：通过 state 中存储上一次的 bom.id 来检测变化
  const [prevBomId, setPrevBomId] = useState(tenantContext.bom.id);

  const [selections, setSelections] = useState<Record<string, string>>(() =>
    buildDefaultSelections(tenantContext.steps),
  );

  const [stepSelections, setStepSelections] = useState<Record<string, string>>(() =>
    buildDefaultStepSelections(tenantContext.steps),
  );

  const [productParams, setProductParams] = useState<Record<string, number | string>>(() =>
    buildDefaultParams(tenantContext.characteristics),
  );

  // tenantContext 变化时重新初始化（React 推荐的 "store prev props in state" 模式）
  if (tenantContext.bom.id !== prevBomId) {
    setPrevBomId(tenantContext.bom.id);
    setSelections(buildDefaultSelections(tenantContext.steps));
    setStepSelections(buildDefaultStepSelections(tenantContext.steps));
    setProductParams(buildDefaultParams(tenantContext.characteristics));
  }

  const setSelection = useCallback((lineId: string, materialId: string) => {
    setSelections((prev) => ({ ...prev, [lineId]: materialId }));
  }, []);

  const setStepSelection = useCallback((stepId: string, operationId: string) => {
    setStepSelections((prev) => ({ ...prev, [stepId]: operationId }));
  }, []);

  const setProductParam = useCallback((code: string, value: number | string) => {
    setProductParams((prev) => ({ ...prev, [code]: value }));
  }, []);

  // 计算输出对象
  const configOutput = useMemo<BomConfigOutput>(
    () => ({
      selections,
      stepSelections,
      productParams,
    }),
    [selections, stepSelections, productParams],
  );

  return {
    selections,
    stepSelections,
    productParams,
    configOutput,
    setSelection,
    setStepSelection,
    setProductParam,
  };
}

/**
 * 判断特征是否为必填
 */
export function isCharacteristicRequired(char: CharacteristicItem): boolean {
  return char.inputMode === 'REQUIRED';
}
