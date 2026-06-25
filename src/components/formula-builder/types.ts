// ─── 公式可视化构建器 类型定义 ────────────────────────────────────

/** 公式 Token — 公式编辑器内部的原子单元 */
export type FormulaToken =
  | { kind: 'field'; code: string; label: string; unit?: string }
  | { kind: 'operator'; value: '+' | '-' | '*' | '/' }
  | { kind: 'number'; value: number; raw: string }
  | { kind: 'function'; name: string }
  | { kind: 'paren'; value: '(' | ')' }
  | { kind: 'comma' };

/** 字段分组 */
export interface FieldGroup {
  name: string;
  fields: FieldDef[];
}

/** 单个可用字段定义 */
export interface FieldDef {
  code: string;
  label: string;
  dataType: string;
  unit?: string;
}

/** 公式编辑器上下文 — 决定可用字段的来源 */
export interface FormulaContext {
  /** 从该实体类型的字段列表加载可用变量 */
  entityTypeCode?: string;
  /** 预提供的字段分组（优先级高于 entityTypeCode） */
  fieldGroups?: FieldGroup[];
  /** 排除的字段编码（派生属性编辑时排除自身） */
  excludeFieldCode?: string;
}

/** 公式可视化构建器 Props */
export interface FormulaBuilderProps {
  value: string | null;
  onChange: (value: string | null) => void;
  disabled?: boolean;
  context: FormulaContext;
  modalTitle?: string;
}
