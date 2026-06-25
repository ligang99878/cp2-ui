/**
 * AI 分架/箱规则配置 — 共享常量与类型（前后端唯一来源）
 *
 * 设计目标：
 * - 消除前端 hard / soft / capacity 多行规则的双向转换心智负担
 * - 前端、后端使用同一份扁平 config 结构与 mode 枚举
 * - 容量空值（large/small）= 等于 standard，由后端 getCapacityForCategory 兜底
 *
 * 后端 TenantRackRuleItem 表的多行存储格式不变（hard/similar_size/max_piece_count），
 * 后端 service 在保存/读取时负责扁平 config ↔ 多行 RuleItem 的映射。
 */

// ============== mode 枚举 ==============

/** 分架模式（按尺寸分类 / 统一容量，二选一） */
export enum GroupingMode {
  /** 按尺寸分类：标准件按短边 + 长边落档为 large / standard / small 三类，各自独立容量 */
  SIZE_CLASSIFIED = 'size_classified',
  /** 统一容量：不区分尺寸，每架最大片数固定 */
  UNIFIED_CAPACITY = 'unified_capacity',
}

// ============== 按尺寸分类的阈值与容量 ==============

/** 按尺寸分类配置 */
export interface SizeClassifiedConfig {
  /** 短边下限（mm，闭区间含端点） */
  shortEdgeMin: number;
  /** 短边上限（mm，闭区间含端点） */
  shortEdgeMax: number;
  /** 长边下限（mm，闭区间含端点） */
  longEdgeMin: number;
  /** 长边上限（mm，闭区间含端点） */
  longEdgeMax: number;
  /** 大尺寸架容量（片）；为空时等于 standardCapacity */
  largeCapacity: number | null;
  /** 标准尺寸架容量（片，必填且 > 0） */
  standardCapacity: number;
  /** 小尺寸架容量（片）；为空时等于 standardCapacity */
  smallCapacity: number | null;
}

// ============== 维度范围/精确匹配参数 ==============

/** 单个硬维度的范围/精确配置 */
export interface DimensionRangeConfig {
  matchMode: 'exact' | 'range';
  /** range 模式断点列表（左闭右开映射为桶标签） */
  breakpoints?: number[];
}

// ============== 扁平 config 主结构 ==============

/** 分架规则扁平配置（前后端共用） */
export interface GroupingRuleConfig {
  /** 分架维度 code 列表（字典序规范化，可为空 = 所有件归同 1 堆） */
  dimensions: string[];
  /** 数值维度的范围/精确匹配参数（key = 维度 code） */
  dimensionParams?: Record<string, DimensionRangeConfig>;
  /** 分架模式（互斥） */
  mode: GroupingMode;
  /** 按尺寸分类参数（mode === SIZE_CLASSIFIED 时必填） */
  sizeClassified?: SizeClassifiedConfig;
  /** 统一容量片数（mode === UNIFIED_CAPACITY 时必填且 > 0） */
  unifiedCapacity?: number;
  /** 最后更新时间（后端写入，前端展示） */
  updatedAt?: string;
  /** 最后更新者（后端写入，前端展示） */
  updatedBy?: string;
}

// ============== 默认值与校验辅助 ==============

/** 默认配置（"未配置"语义；dimensions 字典序为空，mode 默认按尺寸分类） */
export const DEFAULT_GROUPING_RULE_CONFIG: GroupingRuleConfig = {
  dimensions: [],
  mode: GroupingMode.SIZE_CLASSIFIED,
};

/** 将维度数组按字典序规范化（前后端保存前调用，保证存储一致） */
export function normalizeDimensions(dimensions: string[]): string[] {
  return [...new Set(dimensions)].sort();
}

/**
 * 校验扁平 config 的语义完整性（前后端共用，前端表单和后端 DTO 之外的兜底）。
 * 返回错误信息数组；空数组代表通过。
 */
export function validateGroupingRuleConfig(config: GroupingRuleConfig): string[] {
  const errors: string[] = [];

  if (!Object.values(GroupingMode).includes(config.mode)) {
    errors.push(`mode 必须为 ${Object.values(GroupingMode).join(' / ')}`);
  }

  if (config.mode === GroupingMode.SIZE_CLASSIFIED) {
    const sc = config.sizeClassified;
    if (!sc) {
      errors.push('按尺寸分类模式下 sizeClassified 必填');
    } else {
      // 区间合法性
      if (sc.shortEdgeMin > sc.shortEdgeMax) errors.push('短边下限不能大于上限');
      if (sc.longEdgeMin > sc.longEdgeMax) errors.push('长边下限不能大于上限');
      // 关键约束：消除 ⑦ 边界矛盾
      if (sc.shortEdgeMax < sc.longEdgeMin) {
        errors.push('短边上限不能小于长边下限（否则存在分类断层）');
      }
      // 物理约束：短边的上下限不应超过长边对应的上下限
      if (sc.shortEdgeMin > sc.longEdgeMin) errors.push('短边下限不能大于长边下限');
      if (sc.shortEdgeMax > sc.longEdgeMax) errors.push('短边上限不能大于长边上限');
      // 标准容量必填
      if (!sc.standardCapacity || sc.standardCapacity <= 0) {
        errors.push('标准尺寸架容量必须大于 0');
      }
      // 大/小容量可空（兜底等于标准），但非空时必须 > 0
      if (sc.largeCapacity != null && sc.largeCapacity <= 0) {
        errors.push('大尺寸架容量为空时等于标准，非空时必须大于 0');
      }
      if (sc.smallCapacity != null && sc.smallCapacity <= 0) {
        errors.push('小尺寸架容量为空时等于标准，非空时必须大于 0');
      }
    }
  } else if (config.mode === GroupingMode.UNIFIED_CAPACITY) {
    if (!config.unifiedCapacity || config.unifiedCapacity <= 0) {
      errors.push('统一容量模式下每架最大片数必须大于 0');
    }
  }

  return errors;
}
