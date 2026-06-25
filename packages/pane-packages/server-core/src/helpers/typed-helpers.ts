/**
 * 类型安全辅助函数（typed helpers）
 *
 * 用于在 unknown 值（来源于框架注入、动态对象、JSON 解析等）需要被业务代码访问时，
 * 提供受控的类型断言入口，避免散落 `as any` / `// @ts-ignore` 等绕过类型系统的写法。
 *
 * 使用约束：
 *  - 仅用于「业务侧已知运行时形态、但 TS 静态推断不到」的场景
 *  - 不得用于消除合法的类型不匹配（应优先修正源头类型）
 */

/**
 * 将 unknown 值安全转为 Record<string, any>（动态键值对象）
 *
 * 用于安全访问动态对象属性（dynamic property access）的场景，
 * 例如读取 JSONB 字段、外部 API 响应、运行时反射注入的对象等。
 *
 * 输入非 object 或为 null 时返回空对象 `{}`，调用方可放心进行属性访问。
 *
 * @param value - 任意来源的 unknown 值
 * @returns 始终是一个对象（Record<string, any>），可安全读取任意键
 */
export function typedRecord(value: unknown): Record<string, unknown> {
  if (value !== null && typeof value === 'object') {
    return value as Record<string, unknown>;
  }
  return {};
}

/**
 * 泛型类型断言（generic type assertion），将 unknown 值安全转为指定类型 T
 *
 * 用于框架注入对象（framework-injected objects）已知运行时类型、
 * 但 TS 类型系统无法推断的场景，例如：
 *  - `req.user`（Passport 注入的用户对象）
 *  - `job.data`（队列任务的负载，BullMQ payload）
 *  - 反序列化结果（deserialized JSON）
 *
 * 调用方需自行保证运行时形态确实匹配 T，本函数不做运行时校验（runtime validation）。
 *
 * @typeParam T - 目标类型
 * @param value - 任意来源的 unknown 值
 * @returns 被断言为 T 的同一引用
 */
export function typedResult<T>(value: unknown): T {
  return value as T;
}
