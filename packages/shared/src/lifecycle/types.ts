/**
 * Lifecycle SDK 核心类型定义
 * 前后端共用的声明式状态机接口
 */

/** 门控类型 */
export type GateType =
  | 'OPERATOR'
  | 'APPROVAL'
  | 'AUTO'
  | 'SYSTEM'
  | 'TIMEOUT'
  | 'CONDITION';

/** 状态配置 */
export interface StateConfig {
  /** 中文显示名 */
  label: string;
  /** 是否终态 */
  terminal?: boolean;
  /** 该状态下实体是否可编辑 */
  editable?: boolean;
  /** 前端标签颜色（antd Tag color） */
  color?: string;
}

/** 门控定义 */
export interface GateDefinition {
  type: GateType;
  /** 门控配置（如 APPROVAL 的 flowCode、TIMEOUT 的时长等） */
  config?: Record<string, unknown>;
}

/** 转换定义 */
export interface TransitionDefinition<TState extends string = string> {
  /** 触发标识（SUBMIT/APPROVE/SHIP/CLOSE...） */
  trigger: string;
  /** 源状态（支持多源） */
  from: TState | TState[];
  /** 目标状态 */
  to: TState;
  /** 门控 */
  gate: GateDefinition;
  /** 所需权限码 */
  permission?: string;
  /** 中文操作名（前端按钮文案） */
  label: string;
  /** 副作用处理器名 */
  onComplete?: string;
}

/** 生命周期定义（声明式状态图） */
export interface LifecycleDefinition<TState extends string = string> {
  /** 实体类型标识 */
  entityType: string;
  /** 实体表中状态字段名 */
  statusField: string;
  /** 所有合法状态 */
  states: Record<TState, StateConfig>;
  /** 所有合法转换 */
  transitions: TransitionDefinition<TState>[];
}
