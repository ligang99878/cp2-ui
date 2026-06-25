/**
 * prisma.helpers.ts — Prisma 类型安全辅助函数。
 *
 * 集中管理 JSON / Decimal 字段的类型断言，避免业务代码中散落
 * `as unknown as Prisma.InputJsonValue` / `as unknown as Prisma.Decimal` 等显式断言。
 *
 * 配合 `apps/server/src/types/json-logic-js.d.ts` 等 ambient 声明，
 * 一并构成 server-core 的"类型安全基础设施"。
 */

import type { Decimal, InputJsonValue } from '@prisma/client/runtime/library';

/**
 * 将任意值安全转换为 Prisma.InputJsonValue。
 * 集中管理 JSON 字段的类型断言，避免业务代码中出现 as unknown as。
 *
 * 使用场景：写入 Prisma `Json` 字段时，业务侧持有的对象类型与 Prisma 内部
 * `InputJsonValue` 联合类型不完全兼容（递归泛型 + readonly 数组等），
 * 由本函数统一执行收口断言。
 *
 * @param value 任意可被 JSON 序列化的值（对象、数组、原始值）
 * @returns Prisma 接受的 InputJsonValue
 */
export function asPrismaJson(value: unknown): InputJsonValue {
  return value as InputJsonValue;
}

/**
 * 将数值安全转换为 Prisma.Decimal 或 null。
 * 集中管理 Decimal 字段的类型断言，避免业务代码中出现 as unknown as。
 *
 * 使用场景：写入 Prisma `Decimal` 字段时，业务侧通常持有 number / string，
 * Prisma 接受 `Decimal | string | number`，但部分场景（嵌套 update.set）
 * 仅暴露 Decimal 类型，由本函数统一收口。
 *
 * @param value 数值（number / 字符串数值）；null / undefined 直接转为 null
 * @returns Prisma.Decimal 或 null
 */
export function asPrismaDecimal(
  value: number | string | null | undefined,
): Decimal | null {
  if (value == null) return null;
  return value as unknown as Decimal;
}
