/**
 * Redis client DI token —— re-export shim 直接转发 @pane/iam-core。
 *
 * 设计说明：
 *   - notification-core 的 SMS / Queue 模块通过 @Inject(REDIS_CLIENT) 消费 ioredis 实例。
 *   - 真正的 Redis Provider（连接配置）由宿主应用 apps/server/src/platform/redis/redis.module.ts 提供。
 *
 * 历史背景：
 *   该 Symbol 一度由 notification-core 自行定义，但 @pane/iam-core 同样
 *   存在 @Inject(REDIS_CLIENT) 的多个消费方（token-cache / login-throttle /
 *   users-service 等）。由于 iam-core 不依赖 notification-core，二者
 *   独立持有的 Symbol() 不是同一实例，导致宿主 RedisModule 仅能对齐一边。
 *   现统一以 @pane/iam-core 为 canonical 定义点，本文件改为 re-export shim
 *   保证跨包 Symbol identity（标记同一性）一致。
 */
export { REDIS_CLIENT } from '@pane/iam-core';
