/**
 * RPN（逆波兰表示法）公式类型定义
 *
 * 公式表达式统一存储为 RPN JSON 数组，写入时标准化，运行时零解析成本。
 */

// ─── RPN Token 类型 ─────────────────────────────────────────────

/** 字段引用 token：本对象属性 "qty" 或跨对象 "Material.thickness" */
export interface RpnFieldToken {
  field: string;
}

/** 数字常量 token */
export interface RpnNumToken {
  num: number;
}

/** 二元运算符 token */
export interface RpnOpToken {
  op: '+' | '-' | '*' | '/';
}

/** 函数调用 token（携带参数个数） */
export interface RpnFuncToken {
  func: string;
  arity: number;
}

/** RPN token 联合类型 */
export type RpnToken = RpnFieldToken | RpnNumToken | RpnOpToken | RpnFuncToken;

// ─── Type Guards ────────────────────────────────────────────────

export function isFieldToken(t: RpnToken): t is RpnFieldToken {
  return 'field' in t;
}

export function isNumToken(t: RpnToken): t is RpnNumToken {
  return 'num' in t;
}

export function isOpToken(t: RpnToken): t is RpnOpToken {
  return 'op' in t;
}

export function isFuncToken(t: RpnToken): t is RpnFuncToken {
  return 'func' in t;
}

// ─── 存储格式 ───────────────────────────────────────────────────

/** PropertySchemaItem.derivationConfig 存储格式 */
export interface DerivationConfigRpn {
  /** RPN 数组（计算唯一真相） */
  expression: RpnToken[];
  /** 自动提取的依赖字段列表 */
  dependsOn: string[];
  /** 用户输入的中缀表达式（编辑器回显用） */
  inputFormula: string;
  /** 可选说明 */
  description?: string;
}

/** BomLine 公式存储格式 */
export interface BomLineFormulaRpn {
  /** RPN 数组 */
  expression: RpnToken[];
  /** 变量映射（参数名→特征 code） */
  variables?: Record<string, string>;
  /** 原始中缀 */
  inputFormula: string;
}

// ─── 求值结果 ───────────────────────────────────────────────────

/** RPN 求值结果 */
export interface RpnEvalResult {
  success: boolean;
  value?: number;
  error?: string;
}

// ─── 内置函数注册表 ─────────────────────────────────────────────

/** 内置函数名集合（用于解析器验证） */
export const RPN_BUILT_IN_FUNCTIONS = new Set([
  'ROUND',
  'ABS',
  'IF',
  'SUM',
  'AVG',
  'MAX',
  'MIN',
]);
