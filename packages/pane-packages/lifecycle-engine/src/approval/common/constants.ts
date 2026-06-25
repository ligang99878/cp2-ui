/**
 * Workflow domain constants
 * 工作流域常量定义
 *
 * 所有英文枚举值在注释中给出中文释义。
 * Workflow 表的字符串字段（如 status / nodeType 等）使用这些常量做强类型约束。
 */

/** 节点类型（Node types） */
export enum NodeType {
  START = 'START',           // 开始节点
  END = 'END',               // 结束节点
  APPROVAL = 'APPROVAL',     // 审批节点
  CONDITION = 'CONDITION',   // 条件分支节点
  CC = 'CC',                 // 抄送节点
  GATEWAY = 'GATEWAY',       // 网关节点
}

/** 协作模式（Cooperation modes） */
export enum CooperateMode {
  SINGLE = 'SINGLE',         // 单人审批
  AND = 'AND',               // 会签（所有人通过才通过）
  OR = 'OR',                 // 或签（任一人通过即通过）
  VOTE = 'VOTE',             // 票签（达到阈值比例通过）
  SEQUENTIAL = 'SEQUENTIAL', // 依次审批（按顺序串行）
}

/** 审批人规则类型（Approver rule types） */
export enum ApproverRuleType {
  USER = 'USER',                               // 指定用户
  ROLE = 'ROLE',                               // 指定角色
  DEPT = 'DEPT',                               // 指定部门
  SUPERVISOR = 'SUPERVISOR',                   // 发起人主管（N级）
  INITIATOR_DEPT_HEAD = 'INITIATOR_DEPT_HEAD', // 发起人部门负责人
  EXPRESSION = 'EXPRESSION',                   // 表达式动态解析
  FREE = 'FREE',                               // 自由指定（发起时选人）
}

/** 流程定义状态（Flow definition status） */
export enum FlowDefinitionStatus {
  DRAFT = 'DRAFT',           // 草稿
  PUBLISHED = 'PUBLISHED',   // 已发布
  ARCHIVED = 'ARCHIVED',     // 已归档
}

/** 流程实例状态（Flow instance status） */
export enum FlowInstanceStatus {
  RUNNING = 'RUNNING',       // 运行中
  COMPLETED = 'COMPLETED',   // 已完成（审批通过）
  REJECTED = 'REJECTED',     // 已驳回
  CANCELLED = 'CANCELLED',   // 已取消
}

/** 审批任务状态（Flow task status） */
export enum FlowTaskStatus {
  PENDING = 'PENDING',       // 待处理
  APPROVED = 'APPROVED',     // 已通过
  REJECTED = 'REJECTED',     // 已驳回
  CANCELLED = 'CANCELLED',   // 已取消
  DELEGATED = 'DELEGATED',   // 已转办
}

/** 审批动作（Approval actions） */
export enum FlowAction {
  START = 'START',                 // 发起
  APPROVE = 'APPROVE',             // 通过
  REJECT = 'REJECT',               // 驳回
  DELEGATE = 'DELEGATE',           // 转办
  ADD_SIGN = 'ADD_SIGN',           // 加签
  REMOVE_SIGN = 'REMOVE_SIGN',     // 减签
  RETURN = 'RETURN',               // 退回到指定节点
  CANCEL = 'CANCEL',               // 撤回/取消
  AUTO_COMPLETE = 'AUTO_COMPLETE', // 超时自动完成
}

/** 流程定义作用域（Flow definition scope） */
export enum FlowScope {
  PLATFORM = 'PLATFORM',     // 平台级模板
  TENANT = 'TENANT',         // 租户级自定义
}

/** 跳转类型（Skip/transition type） */
export enum SkipType {
  PASS = 'PASS',             // 通过时跳转
  REJECT = 'REJECT',         // 驳回时跳转
}

/** Feature flag 键名（Tenant feature flag keys） */
export const FEATURE_FLAGS = {
  /** 工作流自助配置（流程定义的创建/更新/发布等仅在该开关开启时允许） */
  WORKFLOW_SELF_CONFIG: 'workflow_self_config',
} as const;

/** 业务类型（Business types for workflow integration） */
export enum BusinessType {
  ITEM = 'ITEM',               // 物料
  BOM = 'BOM',                 // BOM
  LEAVE = 'LEAVE',             // 请假
  EXPENSE = 'EXPENSE',         // 报销
  RESIGNATION = 'RESIGNATION', // 离职
}

/** Workflow 域权限前缀（Permission domain prefix） */
export const WORKFLOW_PERMISSION_DOMAIN = 'workflow';
