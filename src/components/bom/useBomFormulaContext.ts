import { useSiteConfig } from '@pane/web-core';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import type { FormulaCharacteristic, BomSegmentRef } from '@/components/shared/FormulaBuilder';
import { useBomEditorStore } from '@/stores/useBomEditorStore';

import type { ItemDetailResponse, ItemCharacteristicRecord } from '@/types/mdm-relations';

/**
 * useBomFormulaContextQuery — 为 BOM 编辑器中的 FormulaBuilder 提供上下文
 *
 * 功能：
 * 1. 从 BOM 关联物料的特征（characteristics）提取可用变量列表
 * 2. 从当前 BOM 步骤结构中提取物料段位（bomSegments）
 *
 * 用法：
 * ```tsx
 * const { characteristics, bomSegments } = useBomFormulaContextQuery(itemId);
 * <FormulaBuilder characteristics={characteristics} bomSegments={bomSegments} ... />
 * ```
 */
export function useBomFormulaContextQuery(itemId?: string | null) {
  const { apiClient } = useSiteConfig();
  const steps = useBomEditorStore((s) => s.steps);

  // ── Fetch item characteristics (formula variables) ─────────────
  const { data: charData } = useQuery({
    queryKey: ['item-characteristics-for-formula', itemId],
    queryFn: async () => {
      const resp = await apiClient.get(`/api/items/${itemId}/detail`);
      const item = resp.data as ItemDetailResponse;
      return ((item?.itemCharacteristics ?? []) as ItemCharacteristicRecord[])
        .filter((ic: ItemCharacteristicRecord) => ic.isActive !== false)
        .map((ic: ItemCharacteristicRecord) => {
          const char = ic.characteristic;
          return {
            code: char?.code ?? '',
            name: char?.name ?? '',
            role: ic.role ?? undefined,
          };
        });
    },
    enabled: !!itemId,
    staleTime: 60_000,
  });

  // ── Build characteristics list ──────────────────────────────────
  const characteristics = useMemo<FormulaCharacteristic[]>(() => {
    return charData ?? [];
  }, [charData]);

  // ── Build BOM segments from current steps/lines ─────────────────
  const bomSegments = useMemo<BomSegmentRef[]>(() => {
    const segments: BomSegmentRef[] = [];
    const seen = new Set<string>();
    for (const step of steps) {
      for (const line of step.lines) {
        if (line.position && !seen.has(line.position)) {
          seen.add(line.position);
          segments.push({
            segment: line.position,
            label: `${line.position} 物料`,
          });
        }
      }
    }
    return segments;
  }, [steps]);

  return { characteristics, bomSegments };
}
