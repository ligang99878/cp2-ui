"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.REDIS_CLIENT = void 0;
/**
 * Redis client DI token（@pane/iam-core 暂时归属）
 *
 * RedisModule 的实例提供位于 apps/server/src/platform/redis/redis.module.ts；
 * 该路径下 redis.constants.ts 已改为从本文件 re-export，确保 Symbol identity 跨包一致。
 *
 * 说明：本 Symbol 暂随 IAM 一起从 apps/server 迁出（IAM 是其早期 Redis 重度消费方）。
 * 后续可由 @pane/server-core 接管为平台级 token。
 */
exports.REDIS_CLIENT = Symbol('REDIS_CLIENT');
//# sourceMappingURL=redis-client.token.js.map