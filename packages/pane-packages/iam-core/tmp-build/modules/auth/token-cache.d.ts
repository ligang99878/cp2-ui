import type Redis from 'ioredis';
/** Session stored in cache for opaque tokens */
export interface OpaqueTokenSession {
    userId: string;
    username: string;
    membershipId: string;
    tenantId: string;
    roles: string[];
    departmentIds: string[];
}
/**
 * Redis-backed cache for opaque token sessions.
 *
 * Each token maps to a session with a TTL. Redis handles expiration automatically.
 * Supports horizontal scaling — all instances share the same session store.
 */
export declare class TokenCache {
    private readonly redis;
    constructor(redis: Redis);
    get(token: string): Promise<OpaqueTokenSession | null>;
    set(token: string, session: OpaqueTokenSession, ttlMs?: number): Promise<void>;
    delete(token: string): Promise<void>;
    /** Delete all sessions belonging to a user (used when permissions change). */
    deleteByUserId(userId: string): Promise<void>;
    /** Delete all sessions belonging to a membership (used when tenant membership changes). */
    deleteByMembershipId(membershipId: string): Promise<void>;
    /**
     * 撤销指定用户所有已签发的 JWT（密码重置/禁用/角色变更时调用）。
     *
     * 原理：在 Redis 写入 `revokedBefore` 时间戳（当前秒数），TTL = JWT maxAge。
     * IamTokenStrategy.validate 在签名验证后检查 `payload.iat < revokedBefore` → 拒绝。
     */
    revokeUserJwts(userId: string): Promise<void>;
    /**
     * 检查给定 JWT 是否已被撤销。
     *
     * @param userId - JWT payload.sub
     * @param iat    - JWT payload.iat（签发时间，Unix seconds）
     * @returns true 表示已撤销，应拒绝
     */
    isJwtRevoked(userId: string, iat: number): Promise<boolean>;
}
//# sourceMappingURL=token-cache.d.ts.map