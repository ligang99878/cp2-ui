/**
 * 定价查询 Hook（Pricing Resolution Hook）
 *
 * 封装定价 API 调用逻辑，提供 debounce 防抖和静默降级能力。
 * 用于订单创建页中物料/工序选择后自动查询并回填价格。
 */
import { useCallback, useRef } from 'react';

import { resolvePrice } from '../services/pricing-api';
import type {
  PriceQueryPayload,
  PriceResultItem,
  TargetType,
} from '../services/pricing-api';

/** 单项解析结果（Single resolve result） */
export interface PriceResolveResult {
  /** 是否命中价格（found = unitPrice > 0 && source !== 'NOT_FOUND'） */
  found: boolean;
  /** 匹配到的单价（matched unit price） */
  unitPrice: number;
  /** 计价方式（pricing method） */
  pricingMethod?: string;
  /** 价格来源类型（price source type） */
  source: PriceResultItem['source'];
  /** 来源名称，如价格表名或协议名（source name, e.g. price list name） */
  sourceName: string | null;
}

/** Hook 返回值（Hook return type） */
export interface UsePriceResolveReturn {
  /** 批量解析价格（batch resolve prices） */
  resolvePrices: (
    customerId: string | undefined,
    items: Array<{ targetType: TargetType; targetId: string; quantity?: number }>,
  ) => Promise<Map<string, PriceResolveResult>>;
  /** 解析单个物料价格（resolve single material price） */
  resolveMaterialPrice: (
    customerId: string | undefined,
    materialId: string,
    quantity?: number,
  ) => Promise<PriceResolveResult | null>;
  /** 解析单个工序价格（resolve single operation price） */
  resolveOperationPrice: (
    customerId: string | undefined,
    operationId: string,
    quantity?: number,
  ) => Promise<PriceResolveResult | null>;
}

/** Debounce 延迟（毫秒，防止频繁切换物料时多次请求） */
const DEBOUNCE_MS = 300;

/**
 * 定价查询 Hook（usePriceResolve）
 *
 * 提供 debounce 防抖 + 静默降级（网络错误时返回 null，不阻断流程）。
 */
export function usePriceResolve(): UsePriceResolveReturn {
  // debounce timer ref（防抖定时器）
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // abort controller ref（取消上次请求）
  const abortRef = useRef<AbortController | null>(null);

  /**
   * 批量解析价格（batch resolve with debounce）
   * 返回 targetId → PriceResolveResult 的 Map
   */
  const resolvePrices = useCallback(
    async (
      customerId: string | undefined,
      items: Array<{ targetType: TargetType; targetId: string; quantity?: number }>,
    ): Promise<Map<string, PriceResolveResult>> => {
      const resultMap = new Map<string, PriceResolveResult>();
      if (items.length === 0) return resultMap;

      // 取消上次未完成的请求（cancel previous pending request）
      if (abortRef.current) {
        abortRef.current.abort();
      }
      abortRef.current = new AbortController();

      // debounce：等待一段时间后再发起请求（wait before firing request）
      await new Promise<void>((resolve) => {
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(resolve, DEBOUNCE_MS);
      });

      // 构造请求体（build request payload）
      const payload: PriceQueryPayload = {
        customerId: customerId || undefined,
        items: items.map((i) => ({
          targetType: i.targetType,
          targetId: i.targetId,
          quantity: i.quantity,
        })),
      };

      try {
        const response = await resolvePrice(payload);
        // 将结果映射到 Map（map results to Map）
        for (const item of response.results) {
          const found = item.source !== 'NOT_FOUND' && item.unitPrice > 0;
          resultMap.set(item.targetId, {
            found,
            unitPrice: item.unitPrice,
            pricingMethod: item.pricingMethod,
            source: item.source,
            sourceName: item.sourceName,
          });
        }
      } catch (error) {
        // 静默降级：网络错误等不阻断流程（silent fallback on network errors）
        console.warn('[Pricing] resolvePrice 调用失败，降级为手动输入模式:', error);
      }

      return resultMap;
    },
    [],
  );

  /** 解析单个物料价格（resolve single material price） */
  const resolveMaterialPrice = useCallback(
    async (
      customerId: string | undefined,
      materialId: string,
      quantity?: number,
    ): Promise<PriceResolveResult | null> => {
      const results = await resolvePrices(customerId, [
        { targetType: 'MATERIAL', targetId: materialId, quantity },
      ]);
      return results.get(materialId) ?? null;
    },
    [resolvePrices],
  );

  /** 解析单个工序价格（resolve single operation price） */
  const resolveOperationPrice = useCallback(
    async (
      customerId: string | undefined,
      operationId: string,
      quantity?: number,
    ): Promise<PriceResolveResult | null> => {
      const results = await resolvePrices(customerId, [
        { targetType: 'OPERATION', targetId: operationId, quantity },
      ]);
      return results.get(operationId) ?? null;
    },
    [resolvePrices],
  );

  return {
    resolvePrices,
    resolveMaterialPrice,
    resolveOperationPrice,
  };
}
