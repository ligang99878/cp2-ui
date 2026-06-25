/**
 * 前端枚举展示配置（标签 + 颜色）
 * 枚举值从 @pane-mdg/shared 导入，颜色为前端专属配置
 */
import {
  InputMode,
} from '@pane-mdg/shared';

/* ── CharacteristicDataType（当前 DB 存储小写） ──────────────── */

export const DATA_TYPE_LABELS: Record<string, string> = {
  // 核心类型
  enum: '枚举',
  string: '文本',
  number: '数值',
  integer: '整数',
  boolean: '布尔',
  date: '日期',
  datetime: '日期时间',
  reference: '对象引用',
  // 扩展类型
  file: '文件',
  drawing: '画图',
};

export const DATA_TYPE_OPTIONS = [
  { label: '枚举（预定义选项列表）', value: 'enum' },
  { label: '文本（任意文字内容）', value: 'string' },
  { label: '数值（整数或小数）', value: 'number' },
  { label: '整数（整数数值）', value: 'integer' },
  { label: '布尔（是/否判断）', value: 'boolean' },
  { label: '日期（年月日）', value: 'date' },
  { label: '对象引用（从业务对象中选择）', value: 'reference' },
  { label: '文件（文件上传）', value: 'file' },
  { label: '画图（图形绘制）', value: 'drawing' },
] as const;

/* ── CharacteristicRole（role 字段：FIXED / VARIANT / DERIVED / COMPUTED） ── */

export const ROLE_LABELS: Record<string, { text: string; color: string }> = {
  FIXED: { text: '固定值', color: 'blue' },
  VARIANT: { text: '变体', color: 'green' },
  DERIVED: { text: '派生', color: 'purple' },
  COMPUTED: { text: '计算固定', color: 'orange' },
};

export const ROLE_OPTIONS = [
  { label: '固定值（物料固有，所有规格共享）', value: 'FIXED' },
  { label: '变体（下单时由客户选择）', value: 'VARIANT' },
  { label: '派生（下单时由公式动态计算）', value: 'DERIVED' },
  { label: '计算固定（定义时由公式确定，全规格共享）', value: 'COMPUTED' },
] as const;

/* ── InputMode（输入方式）──────────────────────────────────── */

export const INPUT_MODE_CONFIG: Record<string, { label: string; color: string }> = {
  [InputMode.REQUIRED]: { label: '必填', color: 'red' },
  [InputMode.OPTIONAL]: { label: '选填', color: 'blue' },
  [InputMode.READONLY]: { label: '只读', color: 'default' },
  [InputMode.HIDDEN]: { label: '隐藏', color: '' },
};
