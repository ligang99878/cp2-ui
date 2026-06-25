import { Inject, Injectable, Logger } from '@nestjs/common';
import type Redis from 'ioredis';
import { REDIS_CLIENT } from '../../redis';

const KEY_PREFIX = 'system:iam:login-throttle:';
const FAILURES_SUFFIX = ':failures';
const LOCKED_SUFFIX = ':locked';

/**
 * Redis-backed login throttle: per-username failed attempt tracking.
 * - 5 consecutive failures → account locked for 15 minutes
 * - Successful login resets the counter
 * - Entries auto-expire via Redis TTL
 */
@Injectable()
export class LoginThrottleService {
  private readonly logger = new Logger(LoginThrottleService.name);

  /** Max consecutive failures before locking */
  private readonly maxAttempts = 5;

  /** Lock duration in seconds (15 minutes) */
  private readonly lockDurationSeconds = 15 * 60;

  /** Failures TTL in seconds (30 minutes, longer than lock duration) */
  private readonly failuresTtlSeconds = 30 * 60;

  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  /**
   * Check if account is currently locked.
   * Returns { locked: false } or { locked: true, remainingSeconds }
   */
  async isLocked(username: string): Promise<{ locked: boolean; remainingSeconds?: number }> {
    const lockedKey = this.buildLockedKey(username);
    try {
      const ttl = await this.redis.ttl(lockedKey);

      if (ttl <= 0) {
        return { locked: false };
      }

      return {
        locked: true,
        remainingSeconds: ttl,
      };
    } catch {
      this.logger.warn('Redis 连接异常，登录限流检查降级：视为未锁定', {
        username,
      });
      return { locked: false };
    }
  }

  /**
   * Record a failed login attempt. Returns remaining attempts before lock.
   */
  async recordFailure(username: string): Promise<{ remainingAttempts: number; locked: boolean }> {
    const failuresKey = this.buildFailuresKey(username);

    try {
      // Atomically increment failure count
      const failures = await this.redis.incr(failuresKey);

      // Set/refresh TTL for failures key
      await this.redis.expire(failuresKey, this.failuresTtlSeconds);

      if (failures >= this.maxAttempts) {
        // Set lock with TTL
        const lockedKey = this.buildLockedKey(username);
        await this.redis.set(lockedKey, '1', 'EX', this.lockDurationSeconds);
        this.logger.warn('Account locked after repeated failed login attempts', {
          username,
          lockDurationSeconds: this.lockDurationSeconds,
          failures,
        });
        return { remainingAttempts: 0, locked: true };
      }

      return { remainingAttempts: this.maxAttempts - failures, locked: false };
    } catch {
      this.logger.warn('Redis 连接异常，登录失败记录降级：不记录失败次数', {
        username,
      });
      return { remainingAttempts: this.maxAttempts, locked: false };
    }
  }

  /**
   * Reset attempt counter on successful login.
   */
  async recordSuccess(username: string): Promise<void> {
    const failuresKey = this.buildFailuresKey(username);
    const lockedKey = this.buildLockedKey(username);

    try {
      const pipeline = this.redis.pipeline();
      pipeline.del(failuresKey);
      pipeline.del(lockedKey);
      await pipeline.exec();
    } catch {
      this.logger.warn('Redis 连接异常，登录成功记录降级：不清除失败记录', {
        username,
      });
    }
  }

  private buildFailuresKey(username: string): string {
    return `${KEY_PREFIX}${username}${FAILURES_SUFFIX}`;
  }

  private buildLockedKey(username: string): string {
    return `${KEY_PREFIX}${username}${LOCKED_SUFFIX}`;
  }
}
