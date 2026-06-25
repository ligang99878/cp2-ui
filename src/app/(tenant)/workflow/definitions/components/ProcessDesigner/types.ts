/**
 * 流程设计器（ProcessDesigner）内部数据模型
 *
 * 设计器使用「树形」数据结构（线性主干 + CONDITION 分支子树），
 * 与后端扁平的 modelJson 通过 converter.ts 进行双向转换。
 *
 * 注：前端仅暴露当前已实现的子集（START/END/APPROVAL/CONDITION
 * 与 USER/ROLE/FREE 审批人规则），CC/GATEWAY/DEPT/SUPERVISOR 等
 * 等后端能力完善后再补齐。
 */

// ============================================================================
// 枚举常量（不依赖后端包，前端独立定义）
// ============================================================================

/** 节点类型（Node type） */
export const NODE_TYPES = {
  START: 'START', // 开始节点
  END: 'END', // 结束节点
  APPROVAL: 'APPROVAL', // 审批节点
  CONDITION: 'CONDITION', // 条件分支节点
} as const;
export type NodeType = (typeof NODE_TYPES)[keyof typeof NODE_TYPES];

/** 协作模式（Cooperate mode） */
export const COOPERATE_MODES = {
  SINGLE: 'SINGLE', // 单人审批
  AND: 'AND', // 会签
  OR: 'OR', // 或签
  VOTE: 'VOTE', // 票签
  SEQUENTIAL: 'SEQUENTIAL', // 依次审批
} as const;
export type CooperateMode = (typeof COOPERATE_MODES)[keyof typeof COOPERATE_MODES];

/** 审批人规则类型（Approver rule type） */
export const APPROVER_RULE_TYPES = {
  USER: 'USER', // 指定用户
  ROLE: 'ROLE', // 指定角色
  FREE: 'FREE', // 自由指定（发起时选人）
} as const;
export type ApproverRuleType =
  (typeof APPROVER_RULE_TYPES)[keyof typeof APPROVER_RULE_TYPES];

/** 跳转类型（Skip type，与后端保持一致） */
export const SKIP_TYPES = {
  PASS: 'PASS', // 通过跳转
  REJECT: 'REJECT', // 驳回跳转
} as const;
export type SkipType = (typeof SKIP_TYPES)[keyof typeof SKIP_TYPES];

// ============================================================================
// 设计器内部数据结构（树形）
// ============================================================================

/** 审批人规则（Approver rule） */
export interface ApproverRule {
  /** 规则项唯一 ID（前端用于 React key/排序） */
  id: string;
  /** 规则类型 */
  ruleType: ApproverRuleType;
  /** 规则值：用户 ID / 角色 code / FREE 时为空字符串 */
  ruleValue: string;
}

/** 审批节点配置（Approval node config） */
export interface ApprovalConfig {
  /** 协作模式 */
  cooperateMode: CooperateMode;
  /** 审批人规则列表（按 sortOrder 顺序展示） */
  approverRules: ApproverRule[];
  /** 超时时长（小时），可选 */
  timeoutHours?: number;
  /** 票签通过阈值（0-1，仅 cooperateMode=VOTE 时生效） */
  voteThreshold?: number;
}

/** 条件分支（Condition branch） */
export interface ConditionBranch {
  /** 分支唯一 ID */
  id: string;
  /** 分支显示名 */
  name: string;
  /** 是否默认分支（其他分支均不命中时走此路径） */
  isDefault: boolean;
  /** 分支条件表达式（json-logic 格式），默认分支可为空 */
  expression?: unknown;
  /** 分支内的子节点序列（不包含分支收口的同级后续节点） */
  children: DesignerNode[];
}

/** START 节点 */
export interface DesignerStartNode {
  type: typeof NODE_TYPES.START;
  /** 节点唯一 ID（同时作为 nodeCode） */
  id: string;
}

/** END 节点 */
export interface DesignerEndNode {
  type: typeof NODE_TYPES.END;
  /** 节点唯一 ID（同时作为 nodeCode） */
  id: string;
}

/** APPROVAL 审批节点 */
export interface DesignerApprovalNode {
  type: typeof NODE_TYPES.APPROVAL;
  /** 节点唯一 ID（同时作为 nodeCode） */
  id: string;
  /** 节点显示名 */
  name: string;
  /** 审批配置 */
  config: ApprovalConfig;
}

/** CONDITION 条件分支节点 */
export interface DesignerConditionNode {
  type: typeof NODE_TYPES.CONDITION;
  /** 节点唯一 ID（同时作为 nodeCode） */
  id: string;
  /** 分支列表（至少 1 条，建议 ≥1 条普通分支 + 1 条默认分支） */
  branches: ConditionBranch[];
}

/** 设计器节点（联合类型） */
export type DesignerNode =
  | DesignerStartNode
  | DesignerEndNode
  | DesignerApprovalNode
  | DesignerConditionNode;

/** 设计器流程定义（树形结构） */
export interface DesignerFlow {
  /** 线性节点列表：START → 中间节点... → END */
  nodes: DesignerNode[];
}

// ============================================================================
// 后端 modelJson 类型（用于转换器输入/输出）
// ============================================================================

/** modelJson 节点（扁平结构） */
export interface ModelJsonNode {
  /** 节点编码（唯一） */
  nodeCode: string;
  /** 节点名称 */
  nodeName: string;
  /** 节点类型：START/END/APPROVAL/CONDITION/CC/GATEWAY */
  nodeType: string;
  /** 协作模式 */
  cooperateMode?: string;
  /** 票签阈值 */
  voteThreshold?: number;
  /** 超时时长（小时） */
  timeoutHours?: number;
  /** 审批人规则列表 */
  approverRules?: Array<{
    ruleType: string;
    ruleValue: string;
    sortOrder: number;
  }>;
  /** 扩展属性 */
  properties?: Record<string, unknown>;
}

/** modelJson 流转（PASS/REJECT 跳转） */
export interface ModelJsonTransition {
  /** 起始节点编码 */
  fromNodeCode: string;
  /** 目标节点编码 */
  toNodeCode: string;
  /** 跳转类型：PASS / REJECT */
  skipType: string;
  /** 跳转条件（json-logic） */
  skipCondition?: unknown;
  /** 排序 */
  sortOrder: number;
}

/** modelJson 条件分支（CONDITION 节点的分支元数据） */
export interface ModelJsonConditionBranch {
  /** 兼容旧字段：分支所属节点 ID */
  nodeId?: string;
  /** 分支所属 CONDITION 节点编码 */
  nodeCode?: string;
  /** 分支条件表达式（json-logic） */
  expression?: unknown;
  /** 分支命中后的目标节点编码 */
  toNodeCode: string;
  /** 是否默认分支 */
  isDefault: boolean;
  /** 排序 */
  sortOrder: number;
}

/** modelJson 顶层结构 */
export interface ModelJson {
  /** 节点列表 */
  nodes: ModelJsonNode[];
  /** 流转列表 */
  transitions: ModelJsonTransition[];
  /** 条件分支元数据（可选，旧数据可能缺失） */
  conditionBranches?: ModelJsonConditionBranch[];
}
