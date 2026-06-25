import { z } from 'zod';

/** RPN Token 结构 */
export const rpnTokenSchema = z.object({
  type: z.enum(['number', 'var', 'op', 'func']),
  value: z.union([z.string(), z.number()]),
});

export type RpnToken = z.infer<typeof rpnTokenSchema>;

/**
 * formulaVariables 校验 Schema
 *
 * 合法格式：
 * - 变量映射：{ varName: charCode } （值必须为 string）
 * - 可选 rpn 字段：预编译的 RPN 表达式（RpnToken[]）
 *
 * 示例：
 * { "width": "width", "height": "height", "rpn": [{ "type": "var", "value": "width" }, ...] }
 */
export const formulaVariablesSchema = z
  .record(z.string(), z.union([z.string(), z.array(rpnTokenSchema)]))
  .refine(
    (obj) => {
      for (const [key, val] of Object.entries(obj)) {
        if (key === 'rpn') {
          if (!Array.isArray(val)) return false;
        } else {
          if (typeof val !== 'string') return false;
        }
      }
      return true;
    },
    { message: 'formulaVariables 格式错误：除 rpn 外所有字段值必须为 string（变量名→特征编码映射）' },
  )
  .nullable()
  .optional();

export type FormulaVariables = z.infer<typeof formulaVariablesSchema>;
