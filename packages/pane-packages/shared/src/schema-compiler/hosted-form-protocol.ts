/**
 * Hosted Form postMessage 协议类型定义
 *
 * MDG 托管表单页面与下游宿主系统之间的跨窗口通信协议。
 *
 * 安全要求：
 * - postMessage 发送时必须使用明确的 targetOrigin，禁止 '*'
 * - 接收时必须校验 event.origin
 */

// ═══════════════════════════════════════════════════════════════════
// 出站消息（Hosted → 宿主）
// ═══════════════════════════════════════════════════════════════════

/** 表单加载完成 */
export interface PaneFormReadyMessage {
  type: 'PANE_FORM_READY';
  formCode: string;
  meta: {
    totalFields: number;
    ruleCount: number;
    sectionCount: number;
  };
}

/** 表单数据变更 */
export interface PaneFormChangeMessage {
  type: 'PANE_FORM_CHANGE';
  formCode: string;
  data: Record<string, unknown>;
}

/** 表单提交 */
export interface PaneFormSubmitMessage {
  type: 'PANE_FORM_SUBMIT';
  formCode: string;
  data: Record<string, unknown>;
  validation: {
    valid: boolean;
    errors: Array<{ fieldKey: string; message: string }>;
  };
}

/** 表单错误 */
export interface PaneFormErrorMessage {
  type: 'PANE_FORM_ERROR';
  formCode: string;
  error: string;
}

/** 高度变化（iframe 自适应） */
export interface PaneFormResizeMessage {
  type: 'PANE_FORM_RESIZE';
  formCode: string;
  height: number;
}

/** 出站消息联合类型 */
export type PaneFormOutboundMessage =
  | PaneFormReadyMessage
  | PaneFormChangeMessage
  | PaneFormSubmitMessage
  | PaneFormErrorMessage
  | PaneFormResizeMessage;

// ═══════════════════════════════════════════════════════════════════
// 入站命令（宿主 → Hosted）
// ═══════════════════════════════════════════════════════════════════

/** 预填数据 */
export interface PaneFormSetDataCommand {
  type: 'PANE_FORM_SET_DATA';
  data: Record<string, unknown>;
}

/** 切换只读 */
export interface PaneFormSetReadonlyCommand {
  type: 'PANE_FORM_SET_READONLY';
  readonly: boolean;
}

/** 触发提交 */
export interface PaneFormTriggerSubmitCommand {
  type: 'PANE_FORM_TRIGGER_SUBMIT';
}

/** 入站命令联合类型 */
export type PaneFormInboundCommand =
  | PaneFormSetDataCommand
  | PaneFormSetReadonlyCommand
  | PaneFormTriggerSubmitCommand;

// ═══════════════════════════════════════════════════════════════════
// 辅助常量
// ═══════════════════════════════════════════════════════════════════

/** 所有出站消息 type 前缀，用于接收方快速过滤 */
export const PANE_FORM_MESSAGE_PREFIX = 'PANE_FORM_' as const;

/**
 * postMessage 事件结构化类型（structural type）。
 *
 * 等价于浏览器 DOM 的 `MessageEvent<T>`，但不依赖 DOM lib，
 * 这样下游纯 Node 端共享包（oms-shared / wms-shared / pms-shared / @pane-mdg/shared）
 * 在 typecheck 时无需启用 "DOM" lib 也能消费本协议类型。
 */
export interface PaneFormMessageLike<T = unknown> {
  data: T;
}

/** 判断一个 MessageEvent 是否是 PaneForm 协议消息 */
export function isPaneFormMessage(
  event: PaneFormMessageLike,
): event is PaneFormMessageLike<PaneFormOutboundMessage | PaneFormInboundCommand> {
  const data = event.data;
  if (data == null || typeof data !== 'object') {
    return false;
  }
  if (!('type' in data)) {
    return false;
  }
  const type = (data as { type: unknown }).type;
  return typeof type === 'string' && type.startsWith(PANE_FORM_MESSAGE_PREFIX);
}
