"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.TokenCache = void 0;
const common_1 = require("@nestjs/common");
const redis_1 = require("../../redis");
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
let TokenCache = class TokenCache {
    redis;
    constructor(redis) {
        this.redis = redis;
    }
    async get(token) {
        const raw = await this.redis.get(`${KEY_PREFIX}${token}`);
        if (!raw)
            return null;
        return JSON.parse(raw);
    }
    async set(token, session, ttlMs) {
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
    async delete(token) {
        // Get session first to clean up sets
        const raw = await this.redis.get(`${KEY_PREFIX}${token}`);
        if (raw) {
            const session = JSON.parse(raw);
            const pipeline = this.redis.pipeline();
            pipeline.del(`${KEY_PREFIX}${token}`);
            pipeline.srem(`${USER_SET_PREFIX}${session.userId}`, token);
            pipeline.srem(`${MEMBER_SET_PREFIX}${session.membershipId}`, token);
            await pipeline.exec();
        }
        else {
            await this.redis.del(`${KEY_PREFIX}${token}`);
        }
    }
    /** Delete all sessions belonging to a user (used when permissions change). */
    async deleteByUserId(userId) {
        const tokens = await this.redis.smembers(`${USER_SET_PREFIX}${userId}`);
        if (tokens.length === 0)
            return;
        const pipeline = this.redis.pipeline();
        for (const token of tokens) {
            pipeline.del(`${KEY_PREFIX}${token}`);
        }
        pipeline.del(`${USER_SET_PREFIX}${userId}`);
        await pipeline.exec();
    }
    /** Delete all sessions belonging to a membership (used when tenant membership changes). */
    async deleteByMembershipId(membershipId) {
        const tokens = await this.redis.smembers(`${MEMBER_SET_PREFIX}${membershipId}`);
        if (tokens.length === 0)
            return;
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
    async revokeUserJwts(userId) {
        const now = Math.floor(Date.now() / 1000);
        await this.redis.set(`${JWT_REVOKE_PREFIX}${userId}`, String(now), 'EX', JWT_MAX_AGE_S);
    }
    /**
     * 检查给定 JWT 是否已被撤销。
     *
     * @param userId - JWT payload.sub
     * @param iat    - JWT payload.iat（签发时间，Unix seconds）
     * @returns true 表示已撤销，应拒绝
     */
    async isJwtRevoked(userId, iat) {
        const raw = await this.redis.get(`${JWT_REVOKE_PREFIX}${userId}`);
        if (!raw)
            return false;
        const revokedBefore = Number(raw);
        return iat <= revokedBefore;
    }
};
exports.TokenCache = TokenCache;
exports.TokenCache = TokenCache = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, common_1.Inject)(redis_1.REDIS_CLIENT)),
    __metadata("design:paramtypes", [Function])
], TokenCache);
//# sourceMappingURL=token-cache.js.map