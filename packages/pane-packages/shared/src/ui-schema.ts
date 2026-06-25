/**
 * UI Schema 运行时类型契约
 *
 * 定义前端渲染引擎所需的运行时类型接口。
 * 运行时渲染器消费的最终呈现协议
 */

/** 字段渲染模式 */
export type FieldRenderMode = 'edit' | 'view' | 'readonly';

/** 字段可见性规则 */
export interface FieldVisibility {
  /** 是否在列表中显示 */
  showInList?: boolean;
  /** 是否在表单中显示 */
  showInForm?: boolean;
  /** 是否在详情中显示 */
  showInDetail?: boolean;
}

/** 运行时字段呈现描述 */
export interface RuntimeFieldDescriptor {
  /** 字段标识符 */
  key: string;
  /** 显示标签 */
  label: string;
  /** 控件类型标识 */
  widget: string;
  /** 是否必填 */
  required?: boolean;
  /** 字段渲染模式 */
  mode?: FieldRenderMode;
  /** 可见性规则 */
  visibility?: FieldVisibility;
  /** 控件配置（透传给具体渲染器） */
  widgetProps?: Record<string, unknown>;
}

/** 运行时页面 Schema 描述 */
export interface RuntimePageSchema {
  /** 页面标识符 */
  pageKey: string;
  /** 页面标题 */
  title: string;
  /** 字段列表 */
  fields: RuntimeFieldDescriptor[];
}
