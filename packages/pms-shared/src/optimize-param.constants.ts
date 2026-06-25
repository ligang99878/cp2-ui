/**
 * 优化参数配置 — 共享常量与注册表（前后端唯一来源）
 *
 * 设计目标：
 * - 消除前端「中文 paramName → paramType」三元硬编码推断
 * - 后端 FIXED_PARAMS、前端 createInitialParams 不再各自维护一份
 * - SIDES/SIDE_LABELS 等 UI 常量集中管理
 *
 * 关于数据库字段：
 * 当前 TenantOptimizeParameter 表仅以 paramName（中文）作业务唯一键，
 * 本注册表通过 paramName 双向映射 code，避免改 schema。
 */

// ============== 参数类型枚举 ==============

/** 优化参数类型 code（前后端唯一枚举） */
export enum OptimizeParamCode {
  /** 修边量 */
  EDGE_TRIM = 'edge_trim',
  /** 磨边量 */
  GRIND_MARGIN = 'grind_margin',
  /** 掰边量 */
  SNAP_MARGIN = 'snap_margin',
}

// ============== 注册表 ==============

/** 单条参数注册项 */
export interface OptimizeParamRegistryItem {
  /** 业务 code（枚举码） */
  code: OptimizeParamCode;
  /** 数据库 paramName，兼作业务唯一键（与 @@unique([tenantId, paramName]) 对齐） */
  paramName: string;
  /** 显示名称（用于 UI 展示） */
  displayName: string;
  /** 描述 */
  description: string;
  /** 是否支持四边差异化配置（snap_margin 不支持） */
  supportsFourSides: boolean;
  /** 数值单位 */
  unit: string;
}

/**
 * 优化参数注册表 —— 前后端共用唯一来源
 *
 * 后端 ensureFixedParams 通过 upsert 保证每租户都拥有这些参数；
 * 前端通过 paramName 反查 code，避免硬编码三元映射。
 */
export const OPTIMIZE_PARAM_REGISTRY: readonly OptimizeParamRegistryItem[] = [
  {
    code: OptimizeParamCode.EDGE_TRIM,
    paramName: '修边量',
    displayName: '修边量',
    description: '修边量参数配置',
    supportsFourSides: true,
    unit: 'mm',
  },
  {
    code: OptimizeParamCode.GRIND_MARGIN,
    paramName: '磨边量',
    displayName: '磨边量',
    description: '磨边量参数配置',
    supportsFourSides: true,
    unit: 'mm',
  },
  {
    code: OptimizeParamCode.SNAP_MARGIN,
    paramName: '掰边量',
    displayName: '掰边量',
    description: '掰边量参数配置',
    supportsFourSides: false,
    unit: 'mm',
  },
] as const;

// ============== 查询辅助 ==============

/** 通过 paramName 反查 code（替代前端硬编码三元映射） */
export function resolveParamCodeByName(paramName: string): OptimizeParamCode | undefined {
  return OPTIMIZE_PARAM_REGISTRY.find((p) => p.paramName === paramName)?.code;
}

/** 通过 code 查注册项 */
export function getOptimizeParamMeta(code: OptimizeParamCode): OptimizeParamRegistryItem | undefined {
  return OPTIMIZE_PARAM_REGISTRY.find((p) => p.code === code);
}

// ============== 四边方向常量 ==============

/** 四边方向（左/上/右/下） */
export const OPTIMIZE_PARAM_SIDES = ['left', 'top', 'right', 'bottom'] as const;
export type OptimizeParamSide = (typeof OPTIMIZE_PARAM_SIDES)[number];

/** 四边方向中文标签 */
export const OPTIMIZE_PARAM_SIDE_LABELS: Record<OptimizeParamSide, string> = {
  left: '左',
  top: '上',
  right: '右',
  bottom: '下',
};

// ============== 约束模式 ==============

/** 约束模式枚举 */
export enum ConstraintMode {
  /** 离散值匹配 */
  VALUE = 'value',
  /** 范围断点匹配 */
  RANGE = 'range',
}
