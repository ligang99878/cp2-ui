/**
 * 平台写权限 Provider 契约（PlatformWriterProvider contract）
 *
 * metadata-engine 不感知具体业务域实现，
 * 通过此 Provider token 对外暴露「平台写权限断言（platform writer assertion）」：
 *
 *   - 未注入时：按平台用户处理（默认放行，适用于内部调用 / 开发态）；
 *   - 注入后：断言 user.scope === 'platform'，否则抛 ForbiddenException。
 *
 * 注入方式（injection）：
 *   - 业务域（如 MDM）通过 `provide: PLATFORM_WRITER_PROVIDER, useClass`
 *     在 Module 中注册具体实现；
 *   - metadata-engine 内的 Service 使用 `@Inject(PLATFORM_WRITER_PROVIDER) @Optional()`
 *     注入；未注册时按平台用户处理（不限制写权限）。
 */

/** 最小用户形态（与 server-core RequestUser 兼容） */
export interface PlatformWriterUser {
  id: string;
  scope?: string;
  tenantId?: string;
}

/** 平台写权限断言接口 */
export interface IPlatformWriterProvider {
  /**
   * 断言当前用户具有平台写权限。
   * 仅 scope='platform' 的用户可执行；否则抛 ForbiddenException。
   */
  assertPlatformWriter(user: PlatformWriterUser | undefined): void;
}

/** NestJS DI Token */
export const PLATFORM_WRITER_PROVIDER = Symbol('PLATFORM_WRITER_PROVIDER');
