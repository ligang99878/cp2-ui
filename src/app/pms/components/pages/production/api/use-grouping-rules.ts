import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { apiClient } from '@/api-client';
import {
  GroupingMode,
  type GroupingRuleConfig,
  type SizeClassifiedConfig,
} from '@pane-prod/shared';

/**
 * 分架规则 React Query 适配层（扁平 GroupingRuleConfig 版本）
 *
 * 前端唯一消费形态：GroupingRuleConfig（来自 @pane-prod/shared）。
 * 后端 GET/PUT /racks/rule 负责扁平 config ↔ 多行 RuleItem 的映射，对前端透明。
 */

// 共享类型转发（兼容旧 import 路径）
export { GroupingMode } from '@pane-prod/shared';
export type {
  GroupingRuleConfig,
  SizeClassifiedConfig,
  DimensionRangeConfig,
} from '@pane-prod/shared';

// ============== React Query Hooks ==============

const RACKS_KEY = 'racks';

/**
 * 获取分架规则扁平配置。
 *
 * 后端未配置时返回 DEFAULT_GROUPING_RULE_CONFIG（dimensions=[]，mode=SIZE_CLASSIFIED）。
 * 前端将此视为"待填空表单"。
 */
export function useGroupingRulesQuery() {
  return useQuery<GroupingRuleConfig>({
    queryKey: [RACKS_KEY, 'rule'],
    queryFn: async () => {
      const res = await apiClient.get<GroupingRuleConfig>('/racks/rule');
      return res.data;
    },
  });
}

/**
 * 保存分架规则扁平配置（仅保存，不触发自动分架）。
 *
 * Q3 拍板：保存 = 只保存配置，是否重新分架由用户在 IntelligentSchedulingPage 触发。
 */
export function useSaveGroupingRulesMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: GroupingRuleConfig) => {
      const res = await apiClient.put<GroupingRuleConfig>('/racks/rule', data);
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [RACKS_KEY, 'rule'] });
      qc.invalidateQueries({ queryKey: [RACKS_KEY] });
    },
  });
}

/**
 * 使用最新规则重新分架（Q4 拍板）。
 *
 * 在 IntelligentSchedulingPage 提供独立按钮，与"保存配置"解耦。
 * 后端 POST /racks/re-rack 会回收未排产未作废的件，清空空架，并按当前生效规则重新分架。
 */
export function useReRackMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const res = await apiClient.post('/racks/re-rack');
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [RACKS_KEY] });
      qc.invalidateQueries({ queryKey: ['order-pieces'] });
    },
  });
}

// ============== 默认值构造 ==============

/** 构造空白的按尺寸分类参数（用于表单初始填充） */
export function emptySizeClassifiedConfig(): SizeClassifiedConfig {
  return {
    shortEdgeMin: 0,
    shortEdgeMax: 0,
    longEdgeMin: 0,
    longEdgeMax: 0,
    largeCapacity: null,
    standardCapacity: 0,
    smallCapacity: null,
  };
}

/** 判断后端返回的 config 是否为"未配置"状态（无 dimensions 且 sizeClassified 不存在） */
export function isUnconfigured(config: GroupingRuleConfig | undefined | null): boolean {
  if (!config) return true;
  if (config.dimensions.length > 0) return false;
  if (config.mode === GroupingMode.SIZE_CLASSIFIED && config.sizeClassified) return false;
  if (config.mode === GroupingMode.UNIFIED_CAPACITY && config.unifiedCapacity) return false;
  return true;
}
