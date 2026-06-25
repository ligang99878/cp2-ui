import { Inject, Injectable, Logger } from '@nestjs/common';
import type Redis from 'ioredis';
import { REDIS_CLIENT } from '../redis';

/**
 * 幂等性服务 —— 基于 Redis SET NX EX 实现。
 *
 * 使用场景：
 * - Job 提交前检查是否已处理过相同 idempotencyKey
 * - 返回 true = 首次执行（已加锁），false = 重复提交（应跳过）
 */
@Injectable()
export class IdempotencyService {
  private readonly logger = new Logger(IdempotencyService.name);

  /** Redis key 前缀（命名空间隔离） */
  private readonly KEY_PREFIX = 'queue:idempotency:';

  constructor(
    @Inject(REDIS_CLIENT)
    private readonly redis: Redis,
  ) {}

  /**
   * 检查并加锁：若 key 不存在则设置（NX）并设过期时间（EX）。
   *
   * @param key - 幂等性唯一键
   * @param ttlSeconds - 锁过期秒数（过期后允许重新提交）
   * @returns true = 首次执行（锁定成功），false = 重复执行（应跳过）
   */
  async checkAndLock(key: string, ttlSeconds: number): Promise<boolean> {
    const redisKey = `${this.KEY_PREFIX}${key}`;
    const result = await this.redis.set(redisKey, '1', 'EX', ttlSeconds, 'NX');

    if (result === 'OK') {
      this.logger.debug('幂等锁定成功', { redisKey, ttlSeconds });
      return true;
    }

    this.logger.debug('幂等键已存在，跳过', { redisKey });
    return false;
  }

  /**
   * 释放幂等锁（用于 Job 失败后需要重试的场景）。
   */
  async release(key: string): Promise<void> {
    const redisKey = `${this.KEY_PREFIX}${key}`;
    await this.redis.del(redisKey);
    this.logger.debug('幂等锁已释放', { redisKey });
  }
}
