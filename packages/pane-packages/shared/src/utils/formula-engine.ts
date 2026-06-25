/**
 * 公式引擎工具库 — 纯函数，前后端共用
 *
 * MDM 只存储和校验公式，不执行实际计算。
 * 公式语法示例：(${width_mm} * ${height_mm}) / 1000000
 */

// ---------------------------------------------------------------------------
// 常量
// ---------------------------------------------------------------------------

/** 变量引用正则：${variable_code} */
const VAR_PATTERN = /\$\{([^}]*)\}/g;

/** 允许的内置函数名 */
const BUILT_IN_FUNCTIONS = new Set([
  'ROUND',
  'ABS',
  'MAX',
  'MIN',
  'IF',
  'CONVERT_UNIT',
  'CONCAT',
  'JOIN',
]);

/** 合法运算符字符 */
const OPERATOR_CHARS = new Set(['+', '-', '*', '/', '^']);

// ---------------------------------------------------------------------------
// 公式求值上下文（单位转换映射等）
// ---------------------------------------------------------------------------

/** 公式求值上下文 */
export interface FormulaContext {
  /** 单位转换映射，key 格式: "fromCode->toCode"，value 为转换系数 */
  unitConversions?: Record<string, number>;
}

/** 模块级求值上下文（evaluateFormula 执行期间设置，供内部函数访问） */
let _evalContext: FormulaContext | undefined;

// ---------------------------------------------------------------------------
// 1. extractDependencies
// ---------------------------------------------------------------------------

/**
 * 解析公式中的 `${xxx}` 模式，提取所有依赖的属性编码（去重）。
 *
 * @example
 * extractDependencies('(${width_mm} * ${height_mm}) / 1000000')
 * // => ['width_mm', 'height_mm']
 */
export function extractDependencies(formula: string): string[] {
  const deps = new Set<string>();
  let match: RegExpExecArray | null;
  const re = new RegExp(VAR_PATTERN.source, VAR_PATTERN.flags);
  while ((match = re.exec(formula)) !== null) {
    const code = match[1]!.trim();
    if (code.length > 0) {
      deps.add(code);
    }
  }
  return Array.from(deps);
}

// ---------------------------------------------------------------------------
// 2. validateFormulaSyntax
// ---------------------------------------------------------------------------

export interface FormulaSyntaxResult {
  valid: boolean;
  error?: string;
}

/**
 * 校验公式语法（不执行表达式）。
 *
 * 检查项：
 * - 括号配对
 * - `${...}` 变量引用不为空
 * - 运算符合法性（+, -, *, /, ^, ()）
 * - 内置函数名合法
 * - 不能以运算符开头/结尾，不能有连续运算符
 */
export function validateFormulaSyntax(formula: string): FormulaSyntaxResult {
  if (!formula || formula.trim().length === 0) {
    return { valid: false, error: '公式不能为空' };
  }

  // 1. 检查 ${} 变量引用语法
  const varRefRe = /\$\{([^}]*)\}/g;
  let m: RegExpExecArray | null;
  while ((m = varRefRe.exec(formula)) !== null) {
    if (m[1]!.trim().length === 0) {
      return { valid: false, error: '存在空的变量引用 ${}' };
    }
  }

  // 2. 检查括号配对
  let depth = 0;
  for (const ch of formula) {
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    if (depth < 0) {
      return { valid: false, error: '括号不配对：多余的右括号' };
    }
  }
  if (depth !== 0) {
    return { valid: false, error: '括号不配对：缺少右括号' };
  }

  // 3. 将变量引用替换为占位符 "0"，将字符串常量也替换掉，方便后续分析
  const simplified = formula
    .replace(VAR_PATTERN, '0')
    .replace(/'[^']*'/g, '0')   // 移除单引号字符串
    .replace(/"[^"]*"/g, '0');  // 移除双引号字符串

  // 3b. 检查不完整的变量引用（$ 后面不跟 {，或 ${ 后面没有 }）
  //     先移除所有完整变量引用，看剩余部分是否还有 $
  const stripped = formula.replace(VAR_PATTERN, '');
  if (stripped.includes('$')) {
    // 检查是否有反斜杠转义的 $(如 \$)
    if (stripped.includes('\\')) {
      return { valid: false, error: '变量引用不需要转义，请直接使用 ${编码} 格式，不要在 $ 前加反斜杠' };
    }
    // 检查是否有不完整的引用，如 $xxx 或 ${ 缺少 }
    const incompleteVarRe = /\$\{|\$(?!\{)/g;
    const incompleteMatch = incompleteVarRe.exec(stripped);
    if (incompleteMatch) {
      if (incompleteMatch[0] === '${') {
        return { valid: false, error: '存在不完整的变量引用 ${... ，缺少右大括号 }' };
      }
      return { valid: false, error: `变量引用格式错误: 请使用 ${'${编码}'} 格式，当前发现 "${incompleteMatch[0]}"` };
    }
    return { valid: false, error: `公式中包含非法的 $ 符号，变量引用请使用 ${'${编码}'} 格式` };
  }

  // 4. 检查函数名是否合法（形如 NAME(... 的模式）
  const funcRe = /([A-Z_][A-Z_0-9]*)\s*\(/g;
  let fm: RegExpExecArray | null;
  while ((fm = funcRe.exec(simplified)) !== null) {
    if (!BUILT_IN_FUNCTIONS.has(fm[1]!)) {
      return { valid: false, error: `未知函数: ${fm[1]!}` };
    }
  }

  // 5. 检查非法字符（允许：数字、运算符、括号、逗号、空白、小数点、函数名字母/下划线）
  const cleaned = simplified.replace(/[A-Z_][A-Z_0-9]*/g, ''); // 移除函数名
  const illegalRe = /[^0-9+\-*/^().,\s]/;
  const illegal = illegalRe.exec(cleaned);
  if (illegal) {
    // 提供更友好的错误提示
    const ch = illegal[0];
    if (ch === '$' || ch === '{' || ch === '}') {
      return { valid: false, error: `变量引用格式错误，请使用 ${'${编码}'} 格式引用属性值` };
    }
    return { valid: false, error: `非法字符: "${ch}"` };
  }

  // 6. 检查运算符序列：不能以运算符开头/结尾（负号除外），不能有连续运算符
  //    先去掉所有空白再分析 token 序列
  const tokens = tokenize(simplified);
  if (tokens.length === 0) {
    return { valid: false, error: '公式不能为空' };
  }

  // 不能以二元运算符开头（允许 - 作为一元负号）
  if (tokens.length > 0 && isStrictBinaryOp(tokens[0]!) && tokens[0] !== '-') {
    return { valid: false, error: '公式不能以运算符开头' };
  }
  // 不能以运算符结尾
  const last = tokens[tokens.length - 1]!;
  if (isOperator(last)) {
    return { valid: false, error: '公式不能以运算符结尾' };
  }
  // 不能有连续二元运算符（允许 "* -" 这种一元负号）
  for (let i = 1; i < tokens.length; i++) {
    if (isOperator(tokens[i]!) && isOperator(tokens[i - 1]!)) {
      // 允许 op + "-" 的组合作为一元负号
      if (tokens[i] === '-' && isStrictBinaryOp(tokens[i - 1]!)) {
        continue;
      }
      return { valid: false, error: `连续运算符: "${tokens[i - 1]}${tokens[i]}"` };
    }
  }

  return { valid: true };
}

/** 简单 tokenizer：拆分为数字/运算符/括号/逗号 */
function tokenize(expr: string): string[] {
  const tokens: string[] = [];
  const re = /(\d+\.?\d*|[+\-*/^(),]|[A-Z_][A-Z_0-9]*)/g;
  let t: RegExpExecArray | null;
  while ((t = re.exec(expr)) !== null) {
    tokens.push(t[1]!);
  }
  return tokens;
}

function isOperator(tok: string): boolean {
  return OPERATOR_CHARS.has(tok);
}

function isStrictBinaryOp(tok: string): boolean {
  return tok === '+' || tok === '*' || tok === '/' || tok === '^';
}

// ---------------------------------------------------------------------------
// 3. detectCycles
// ---------------------------------------------------------------------------

export interface CycleDetectInput {
  code: string;
  role: string;
  dependsOnCodes: string[];
}

export interface CycleDetectResult {
  valid: boolean;
  /** 拓扑排序后的计算顺序（无循环时） */
  order: string[];
  error?: string;
}

/**
 * 构建有向图，使用 DFS 检测循环依赖。
 * 无循环时返回拓扑排序后的计算顺序。
 *
 * @example
 * detectCycles([
 *   { code: 'area', role: 'DERIVED', dependsOnCodes: ['width_mm', 'height_mm'] },
 *   { code: 'width_mm', role: 'VARIANT', dependsOnCodes: [] },
 *   { code: 'height_mm', role: 'VARIANT', dependsOnCodes: [] },
 * ])
 * // => { valid: true, order: ['width_mm', 'height_mm', 'area'] }
 */
export function detectCycles(allChars: CycleDetectInput[]): CycleDetectResult {
  // 构建邻接表：code → 它依赖的 codes
  const graph = new Map<string, string[]>();
  const allCodes = new Set<string>();

  for (const c of allChars) {
    allCodes.add(c.code);
    if (c.role === 'DERIVED') {
      graph.set(c.code, [...c.dependsOnCodes]);
    } else {
      graph.set(c.code, []);
    }
  }

  // DFS 拓扑排序
  const WHITE = 0; // 未访问
  const GRAY = 1;  // 访问中（在当前路径上）
  const BLACK = 2; // 已完成

  const color = new Map<string, number>();
  for (const code of allCodes) {
    color.set(code, WHITE);
  }

  const order: string[] = [];
  const path: string[] = [];

  function dfs(node: string): string | null {
    color.set(node, GRAY);
    path.push(node);

    const neighbors = graph.get(node) ?? [];
    for (const dep of neighbors) {
      const depColor = color.get(dep);
      if (depColor === GRAY) {
        // 找到循环 — 从 path 中提取环路
        const cycleStart = path.indexOf(dep);
        const cycle = path.slice(cycleStart).concat(dep);
        return `循环依赖: ${cycle.join(' → ')}`;
      }
      if (depColor === WHITE) {
        const err = dfs(dep);
        if (err) return err;
      }
      // BLACK = 已处理，跳过
    }

    path.pop();
    color.set(node, BLACK);
    order.push(node);
    return null;
  }

  for (const code of allCodes) {
    if (color.get(code) === WHITE) {
      const err = dfs(code);
      if (err) {
        return { valid: false, order: [], error: err };
      }
    }
  }

  return { valid: true, order };
}

// ---------------------------------------------------------------------------
// 4. formulaToDisplay
// ---------------------------------------------------------------------------

/**
 * 将公式中的 `${code}` 替换为对应的中文名，并美化运算符显示。
 *
 * @example
 * formulaToDisplay(
 *   '(${width_mm} * ${height_mm})',
 *   { width_mm: '宽度(mm)', height_mm: '高度(mm)' }
 * )
 * // => '(宽度(mm) × 高度(mm))'
 */
export function formulaToDisplay(
  formula: string,
  codeNameMap: Record<string, string>,
): string {
  let display = formula.replace(VAR_PATTERN, (_match, code: string) => {
    const trimmed = code.trim();
    return codeNameMap[trimmed]
      ?? (trimmed.startsWith('BOM_LINE:') ? `[${trimmed.slice(9)}物料]` : `[${trimmed}]`);
  });

  // 美化运算符
  display = display.replace(/\*/g, '×');
  display = display.replace(/\//g, '÷');

  return display;
}

// ---------------------------------------------------------------------------
// 5. evaluateFormula — 预览层轻量求值
// ---------------------------------------------------------------------------

export interface FormulaEvalResult {
  success: boolean;
  value?: number | string;
  error?: string;
}

/**
 * 对公式进行轻量求值（仅用于 MDG 内部预览，不对外输出）。
 *
 * 策略：
 * - 将 `${CHAR-CODE}` 替换为变量 map 中的值
 * - 数值型公式（仅含数字与运算符）→ 安全数学求值
 * - 包含非数值片段 → 视为字符串模板，直接拼接
 *
 * @param formula    - 公式表达式，如 `(${CHAR-WIDTH} * ${CHAR-HEIGHT}) / 1000000`
 * @param variables  - 变量 code → 值 的映射，如 `{ 'CHAR-WIDTH': 1500, 'CHAR-HEIGHT': 2000 }`
 * @param context    - 可选的求值上下文（单位转换映射等）
 */
export function evaluateFormula(
  formula: string,
  variables: Record<string, number | string | null | undefined>,
  context?: FormulaContext,
): FormulaEvalResult {
  if (!formula || formula.trim().length === 0) {
    return { success: false, error: '公式为空' };
  }

  // 设置模块级上下文，供内部函数（如 CONVERT_UNIT）访问
  _evalContext = context;
  try {
    // 检测公式是否以字符串函数开头（CONCAT/JOIN）
    const isStringFunc = /^\s*(CONCAT|JOIN)\s*\(/.test(formula);

    // 提取公式中的变量
    const deps = extractDependencies(formula);
    const missingDeps = deps.filter(
      (d) => variables[d] === undefined || variables[d] === null || variables[d] === '',
    );
    if (missingDeps.length > 0) {
      // 字符串函数（JOIN/CONCAT）允许部分依赖为空——缺失值用空字符串代替，
      // 由 JOIN/CONCAT 自身的过滤逻辑决定如何处理空值
      if (isStringFunc) {
        for (const dep of missingDeps) {
          variables[dep] = '';
        }
      } else {
        return { success: false, error: `缺少变量: ${missingDeps.join(', ')}` };
      }
    }

    // 替换变量引用为实际值
    let expr = formula;
    const re = new RegExp(VAR_PATTERN.source, VAR_PATTERN.flags);
    expr = expr.replace(re, (_match, code: string) => {
      const trimmed = code.trim();
      const val = variables[trimmed];
      if (typeof val === 'number') return String(val);
      const s = String(val);
      // 字符串函数：将字符串值用引号包装，使解析器能正确识别为字符串参数
      if (isStringFunc) {
        // 优先用单引号；若值含单引号则改用双引号
        if (!s.includes("'")) return `'${s}'`;
        if (!s.includes('"')) return `"${s}"`;
        // 极端情况：两种引号都有，去除单引号后用单引号包装
        return `'${s.replace(/'/g, '')}'`;
      }
      return s;
    });

    // 字符串函数 → 专用字符串表达式求值
    if (isStringFunc) {
      return evaluateStringExpr(expr);
    }

    // 判断是否为纯数学表达式：仅含数字、运算符、括号、空白、逗号、小数点、内置函数名、引号字符串
    const mathCheck = expr
      .replace(/[A-Z_][A-Z_0-9]*/g, '') // 移除函数名
      .replace(/'[^']*'/g, '')           // 移除单引号字符串
      .replace(/"[^"]*"/g, '');          // 移除双引号字符串
    const isNumericExpr = /^[\d+\-*/^().,\s]+$/.test(mathCheck);

    if (isNumericExpr) {
      return evaluateNumericExpr(expr);
    }

    // 非纯数学 → 作为字符串模板返回
    return { success: true, value: expr };
  } finally {
    _evalContext = undefined;
  }
}

/** 字符串函数表达式求值（CONCAT/JOIN），复用现有 parseFuncArgs 基础设施 */
function evaluateStringExpr(expr: string): FormulaEvalResult {
  try {
    const state: ParseState = { pos: 0 };
    skipWhitespace(expr, state);
    const funcMatch = expr.slice(state.pos).match(/^([A-Z_][A-Z_0-9]*)\s*\(/);
    if (!funcMatch) return { success: false, error: '无法解析字符串函数' };
    const funcName = funcMatch[1]!;
    state.pos += funcMatch[0].length;
    const args = parseFuncArgs(expr, state);
    return applyStringFunc(funcName, args);
  } catch (e) {
    return { success: false, error: `字符串函数求值失败: ${(e as Error).message}` };
  }
}

/** 字符串函数求值实现 */
function applyStringFunc(name: string, args: (number | string)[]): FormulaEvalResult {
  switch (name) {
    case 'CONCAT':
      return { success: true, value: args.map(String).join('') };
    case 'JOIN': {
      if (args.length < 1) return { success: false, error: 'JOIN 至少需要1个参数(分隔符)' };
      const sep = String(args[0]);
      const parts = args.slice(1).map(String).filter(s => s !== '' && s !== 'null' && s !== 'undefined');
      return { success: true, value: parts.join(sep) };
    }
    default:
      return { success: false, error: `未知字符串函数: ${name}` };
  }
}

/** 安全数学表达式求值（白名单运算符，不使用 eval） */
function evaluateNumericExpr(expr: string): FormulaEvalResult {
  try {
    const result = parseExpression(expr.trim(), { pos: 0 });
    if (typeof result !== 'number' || !isFinite(result)) {
      return { success: false, error: '计算结果无效' };
    }
    return { success: true, value: result };
  } catch (e) {
    return { success: false, error: `计算错误: ${e instanceof Error ? e.message : String(e)}` };
  }
}

// -- 递归下降解析器（安全数学求值，替代 eval） --

interface ParseState {
  pos: number;
}

function parseExpression(expr: string, state: ParseState): number {
  let left = parseTerm(expr, state);
  while (state.pos < expr.length) {
    skipWhitespace(expr, state);
    const ch = expr[state.pos];
    if (ch === '+') {
      state.pos++;
      left = left + parseTerm(expr, state);
    } else if (ch === '-') {
      state.pos++;
      left = left - parseTerm(expr, state);
    } else {
      break;
    }
  }
  return left;
}

function parseTerm(expr: string, state: ParseState): number {
  let left = parseUnary(expr, state);
  while (state.pos < expr.length) {
    skipWhitespace(expr, state);
    const ch = expr[state.pos];
    if (ch === '*') {
      state.pos++;
      left = left * parseUnary(expr, state);
    } else if (ch === '/') {
      state.pos++;
      const divisor = parseUnary(expr, state);
      if (divisor === 0) throw new Error('除以零');
      left = left / divisor;
    } else {
      break;
    }
  }
  return left;
}

function parseUnary(expr: string, state: ParseState): number {
  skipWhitespace(expr, state);
  if (expr[state.pos] === '-') {
    state.pos++;
    return -parsePrimary(expr, state);
  }
  if (expr[state.pos] === '+') {
    state.pos++;
  }
  return parsePrimary(expr, state);
}

function parsePrimary(expr: string, state: ParseState): number {
  skipWhitespace(expr, state);

  // 括号
  if (expr[state.pos] === '(') {
    state.pos++; // skip '('
    const val = parseExpression(expr, state);
    skipWhitespace(expr, state);
    if (expr[state.pos] === ')') state.pos++; // skip ')'
    return val;
  }

  // 内置函数（ROUND, ABS, MAX, MIN, IF, CONVERT_UNIT）
  const funcMatch = expr.slice(state.pos).match(/^([A-Z_][A-Z_0-9]*)\s*\(/);
  if (funcMatch) {
    const funcName = funcMatch[1]!;
    state.pos += funcMatch[0].length;
    const args = parseFuncArgs(expr, state);
    return applyBuiltinFunc(funcName, args);
  }

  // 数字
  const numMatch = expr.slice(state.pos).match(/^(\d+\.?\d*)/);
  if (numMatch) {
    state.pos += numMatch[0].length;
    return parseFloat(numMatch[1]!);
  }

  throw new Error(`意外的字符: "${expr[state.pos]}" (位置 ${state.pos})`);
}

/** 解析函数参数列表，支持数值表达式和引号字符串 */
function parseFuncArgs(expr: string, state: ParseState): (number | string)[] {
  const args: (number | string)[] = [];
  skipWhitespace(expr, state);
  if (expr[state.pos] === ')') {
    state.pos++;
    return args;
  }
  args.push(parseFuncArg(expr, state));
  while (expr[state.pos] === ',') {
    state.pos++;
    args.push(parseFuncArg(expr, state));
  }
  skipWhitespace(expr, state);
  if (expr[state.pos] === ')') state.pos++;
  return args;
}

/** 解析单个函数参数：引号字符串或数值表达式 */
function parseFuncArg(expr: string, state: ParseState): number | string {
  skipWhitespace(expr, state);
  const ch = expr[state.pos];
  // 单引号或双引号字符串
  if (ch === "'" || ch === '"') {
    const quote = ch;
    state.pos++; // skip opening quote
    const start = state.pos;
    while (state.pos < expr.length && expr[state.pos] !== quote) {
      state.pos++;
    }
    const str = expr.slice(start, state.pos);
    if (state.pos < expr.length) state.pos++; // skip closing quote
    return str;
  }
  // 数值表达式
  return parseExpression(expr, state);
}

function applyBuiltinFunc(name: string, args: (number | string)[]): number {
  switch (name) {
    case 'ROUND': {
      const numArgs = args.filter((a): a is number => typeof a === 'number');
      return numArgs.length >= 2
        ? Math.round(numArgs[0]! * Math.pow(10, numArgs[1]!)) / Math.pow(10, numArgs[1]!)
        : Math.round(numArgs[0]!);
    }
    case 'ABS':
      return Math.abs(args[0] as number);
    case 'MAX':
      return Math.max(...(args as number[]));
    case 'MIN':
      return Math.min(...(args as number[]));
    case 'IF':
      // IF(condition, trueVal, falseVal)
      return (args[0] as number) ? (args[1] as number) : ((args[2] as number) ?? 0);
    case 'CONVERT_UNIT': {
      // CONVERT_UNIT(value, fromUnitCode, toUnitCode)
      if (args.length < 3) {
        throw new Error('CONVERT_UNIT 需要3个参数: CONVERT_UNIT(值, 源单位编码, 目标单位编码)');
      }
      const [val, fromCode, toCode] = args;
      if (typeof val !== 'number') {
        throw new Error('CONVERT_UNIT 第一个参数必须是数值');
      }
      if (typeof fromCode !== 'string' || typeof toCode !== 'string') {
        throw new Error('CONVERT_UNIT 第二和第三个参数必须是单位编码字符串');
      }
      const conversionKey = `${fromCode}->${toCode}`;
      const factor = _evalContext?.unitConversions?.[conversionKey];
      if (factor === undefined || factor === null) {
        throw new Error(`未找到单位转换关系: ${fromCode} → ${toCode}`);
      }
      return val * (factor as number);
    }
    default:
      throw new Error(`未知函数: ${name}`);
  }
}

function skipWhitespace(expr: string, state: ParseState): void {
  while (state.pos < expr.length && /\s/.test(expr[state.pos]!)) {
    state.pos++;
  }
}

// ---------------------------------------------------------------------------
// 6. computeEvaluationOrder — 多阶段求值顺序
// ---------------------------------------------------------------------------

export interface EvaluationCharacteristic {
  code: string;
  name: string;
  role: string;
  dependsOnCodes: string[];
  hasDerivedFormula: boolean;
  hasVisibilityRule: boolean;
}

export interface EvaluationStep {
  phase: 'derivedFormula' | 'visibilityRule';
  code: string;
  name: string;
  dependsOn: string[];
}

export interface EvaluationOrderResult {
  valid: boolean;
  /** 按阶段排列的求值步骤：derivedFormula 阶段在前，visibilityRule 阶段在后 */
  steps: EvaluationStep[];
  error?: string;
}

/**
 * 计算多阶段求值顺序。
 *
 * 规则（参考 SAP VC Procedure → Precondition 模式）：
 * 1. **第一阶段 derivedFormula**：按拓扑排序依次计算派生公式
 * 2. **第二阶段 visibilityRule**：所有派生值计算完毕后，再求值可见性条件
 *
 * 此函数仅生成声明式元数据，不执行公式。下游系统按此顺序求值。
 */
export function computeEvaluationOrder(chars: EvaluationCharacteristic[]): EvaluationOrderResult {
  // Phase 1: topological sort of derived formulas
  const derivedChars = chars.filter((c) => c.role === 'DERIVED' && c.hasDerivedFormula);
  const cycleInput: CycleDetectInput[] = chars.map((c) => ({
    code: c.code,
    role: c.role,
    dependsOnCodes: c.dependsOnCodes,
  }));

  const cycleResult = detectCycles(cycleInput);
  if (!cycleResult.valid) {
    return { valid: false, steps: [], error: cycleResult.error };
  }

  const codeNameMap = new Map(chars.map((c) => [c.code, c.name]));
  const derivedSet = new Set(derivedChars.map((c) => c.code));
  const steps: EvaluationStep[] = [];

  // Phase 1 steps: derived formulas in topological order
  for (const code of cycleResult.order) {
    if (derivedSet.has(code)) {
      const char = chars.find((c) => c.code === code)!;
      steps.push({
        phase: 'derivedFormula',
        code,
        name: codeNameMap.get(code) ?? code,
        dependsOn: char.dependsOnCodes,
      });
    }
  }

  // Phase 2 steps: visibility rules (order doesn't matter among them, but after all derivedFormulas)
  for (const char of chars) {
    if (char.hasVisibilityRule) {
      steps.push({
        phase: 'visibilityRule',
        code: char.code,
        name: codeNameMap.get(char.code) ?? char.code,
        dependsOn: char.dependsOnCodes,
      });
    }
  }

  return { valid: true, steps };
}
