/**
 * Workflow Domain Provider Interface
 * 审批工作流域跨域契约
 *
 * Defines the approval workflow capabilities that the workflow engine exposes
 * to other business domains (MDM / OMS / WMS / PMS / FMS / IAM ...).
 * 定义审批工作流引擎向其他业务域暴露的审批能力。
 *
 * Other domains consume this interface to start approvals and query approval status,
 * and listen to WORKFLOW_EVENTS to react to approval lifecycle changes.
 * 其他域通过此接口发起审批与查询审批状态，并通过监听 WORKFLOW_EVENTS 响应审批生命周期变更。
 *
 * Implementation lives in the @pane/lifecycle-engine package (approval/ subdirectory).
 * 具体实现位于 @pane/lifecycle-engine 包内的 approval/ 子目录。
 */

// DI Token（依赖注入令牌） — used as Inject() symbol for cross-domain wiring
export const WORKFLOW_PROVIDER = Symbol('WORKFLOW_PROVIDER');

/**
 * Workflow cross-domain contract interface
 * 工作流跨域契约接口
 */
export interface WorkflowProvider {
  /**
   * Start an approval process
   * 发起审批
   */
  startApproval(tenantId: string, params: StartApprovalParams): Promise<StartApprovalResult>;

  /**
   * Get approval status
   * 查询审批状态
   */
  getApprovalStatus(
    tenantId: string,
    businessType: string,
    businessId: string,
  ): Promise<ApprovalStatusResult>;
}

/**
 * Start approval input parameters (tenantId is a separate first argument)
 * 发起审批入参（tenantId 作为独立首参数传入）
 */
export interface StartApprovalParams {
  /** Flow code — 流程编码（用于定位流程模板） */
  flowCode: string;
  /** Business type — 业务类型: ITEM / BOM / ORDER / LEAVE / EXPENSE ... */
  businessType: string;
  /** Business document ID — 业务单据ID */
  businessId: string;
  /** Initiator user ID — 发起人ID */
  initiatorId: string;
  /** Business variables for condition routing — 业务变量（条件判断用） */
  variables: Record<string, unknown>;
}

/**
 * @deprecated Use StartApprovalParams instead. Kept for backward compatibility during migration.
 */
export type StartApprovalInput = StartApprovalParams & { tenantId: string };

/**
 * Start approval result
 * 发起审批结果
 */
export interface StartApprovalResult {
  /** Workflow instance ID — 流程实例ID */
  instanceId: string;
}

/**
 * Approval status result
 * 审批状态结果
 */
export interface ApprovalStatusResult {
  /** Workflow instance ID — 流程实例ID */
  instanceId: string;
  /** Status — RUNNING / COMPLETED / REJECTED / CANCELLED */
  status: string;
  /** Current node code — 当前节点编码 */
  currentNodeCode: string | null;
  /** Current node name — 当前节点名称 */
  currentNodeName: string | null;
}

/**
 * Workflow event constants
 * 工作流事件常量
 */
export const WORKFLOW_EVENTS = {
  /** Approval process started — 审批流程已启动 */
  APPROVAL_STARTED: 'workflow.approval.started',
  /** Single approval step completed — 单步审批完成 */
  APPROVAL_STEP_COMPLETED: 'workflow.approval.step-completed',
  /** Whole approval process completed (passed) — 全流程审批通过 */
  APPROVAL_COMPLETED: 'workflow.approval.completed',
  /** Approval rejected — 审批被驳回 */
  APPROVAL_REJECTED: 'workflow.approval.rejected',
} as const;

/**
 * Workflow event type union (literal types)
 * 工作流事件类型联合（字面量类型）
 */
export type WorkflowEventType = (typeof WORKFLOW_EVENTS)[keyof typeof WORKFLOW_EVENTS];

/**
 * Approval event payload
 * 审批事件载荷
 */
export interface WorkflowEventPayload {
  /** Tenant ID — 租户ID */
  tenantId: string;
  /** Workflow instance ID — 流程实例ID */
  instanceId: string;
  /** Flow code — 流程编码 */
  flowCode: string;
  /** Business type — 业务类型 */
  businessType: string;
  /** Business document ID — 业务单据ID */
  businessId: string;
  /** Action type — 操作类型 */
  action: string;
  /** Operator user ID — 操作人ID */
  operatorId: string;
  /** Current node code — 当前节点编码 */
  nodeCode?: string;
  /** Approval comment — 审批意见 */
  comment?: string;
}
