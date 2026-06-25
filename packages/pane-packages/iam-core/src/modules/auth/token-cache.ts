import { Inject, Injectable, Logger } from '@nestjs/common';
import type Redis from 'ioredis';
import { REDIS_CLIENT } from '../../redis';

/** Session stored in cache for opaque tokens */
export interface OpaqueTokenSession {
  userId: string;
  username: string;
  membershipId: string;
  tenantId: string;
  roles: string[];
  departmentIds: string[];
}

/** Default access token TTL in seconds (15 minutes) */
const DEFAULT_TTL_S = 15 * 60;

const KEY_PREFIX = 'iam:session:';
const USER_SET_PREFIX = 'iam:user-sessions:';
const MEMBER_SET_PREFIX = 'iam:member-sessions:';
const JWT_REVOKE_PREFIX = 'iam:jwt-revoked:user:';

/** JWT default max-age in seconds (must match JWT_EXPIRATION env; fallback 15min). */
const JWT_MAX_AGE_S = 15 * 60;

/**
 * Redis-backed cache for opaque token sessions.
 *
 * Each token maps to a session with a TTL. Redis handles expiration automatically.
 * Supports horizontal scaling — all instances share the same session store.
 */
@Injectable()
export class TokenCache {
  private readonly logger = new Logger(TokenCache.name);
  private jwtRevocationCheckWarned = false;

  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  async get(token: string): Promise<OpaqueTokenSession | null> {
    const raw = await this.redis.get(`${KEY_PREFIX}${token}`);
    if (!raw) return null;
    return JSON.parse(raw) as OpaqueTokenSession;
  }

  async set(token: string, session: OpaqueTokenSession, ttlMs?: number): Promise<void> {
    const ttlS = ttlMs ? Math.ceil(ttlMs / 1000) : DEFAULT_TTL_S;
    const pipeline = this.redis.pipeline();

    // Store session
    pipeline.set(`${KEY_PREFIX}${token}`, JSON.stringify(session), 'EX', ttlS);

    // Add to user's session set (for bulk deletion)
    pipeline.sadd(`${USER_SET_PREFIX}${session.userId}`, token);
    pipeline.expire(`${USER_SET_PREFIX}${session.userId}`, ttlS);

    // Add to membership's session set (for bulk deletion)
    pipeline.sadd(`${MEMBER_SET_PREFIX}${session.membershipId}`, token);
    pipeline.expire(`${MEMBER_SET_PREFIX}${session.membershipId}`, ttlS);

    await pipeline.exec();
  }

  async delete(token: string): Promise<void> {
    // Get session first to clean up sets
    const raw = await this.redis.get(`${KEY_PREFIX}${token}`);
    if (raw) {
      const session = JSON.parse(raw) as OpaqueTokenSession;
      const pipeline = this.redis.pipeline();
      pipeline.del(`${KEY_PREFIX}${token}`);
      pipeline.srem(`${USER_SET_PREFIX}${session.userId}`, token);
      pipeline.srem(`${MEMBER_SET_PREFIX}${session.membershipId}`, token);
      await pipeline.exec();
    } else {
      await this.redis.del(`${KEY_PREFIX}${token}`);
    }
  }

  /** Delete all sessions belonging to a user (used when permissions change). */
  async deleteByUserId(userId: string): Promise<void> {
    const tokens = await this.redis.smembers(`${USER_SET_PREFIX}${userId}`);
    if (tokens.length === 0) return;

    const pipeline = this.redis.pipeline();
    for (const token of tokens) {
      pipeline.del(`${KEY_PREFIX}${token}`);
    }
    pipeline.del(`${USER_SET_PREFIX}${userId}`);
    await pipeline.exec();
  }

  /** Delete all sessions belonging to a membership (used when tenant membership changes). */
  async deleteByMembershipId(membershipId: string): Promise<void> {
    const tokens = await this.redis.smembers(`${MEMBER_SET_PREFIX}${membershipId}`);
    if (tokens.length === 0) return;

    const pipeline = this.redis.pipeline();
    for (const token of tokens) {
      pipeline.del(`${KEY_PREFIX}${token}`);
    }
    pipeline.del(`${MEMBER_SET_PREFIX}${membershipId}`);
    await pipeline.exec();
  }

  // ── JWT 主动撤销（用户级） ─────────────────────────────────

  /**
   * 撤销指定用户所有已签发的 JWT（密码重置/禁用/角色变更时调用）。
   *
   * 原理：在 Redis 写入 `revokedBefore` 时间戳（当前秒数），TTL = JWT maxAge。
   * IamTokenStrategy.validate 在签名验证后检查 `payload.iat < revokedBefore` → 拒绝。
   */
  async revokeUserJwts(userId: string): Promise<void> {
    const now = Math.floor(Date.now() / 1000);
    await this.redis.set(
      `${JWT_REVOKE_PREFIX}${userId}`,
      String(now),
      'EX',
      JWT_MAX_AGE_S,
    );
  }

  /**
   * 检查给定 JWT 是否已被撤销。
   *
   * @param userId - JWT payload.sub
   * @param iat    - JWT payload.iat（签发时间，Unix seconds）
   * @returns true 表示已撤销，应拒绝
   */
  async isJwtRevoked(userId: string, iat: number): Promise<boolean> {
    try {
      const raw = await this.redis.get(`${JWT_REVOKE_PREFIX}${userId}`);
      if (!raw) return false;
      const revokedBefore = Number(raw);
      return iat <= revokedBefore;
    } catch (error) {
      if (!this.jwtRevocationCheckWarned) {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.warn('JWT revocation check skipped because Redis is unavailable', { message });
        this.jwtRevocationCheckWarned = true;
      }
      return false;
    }
  }
}
