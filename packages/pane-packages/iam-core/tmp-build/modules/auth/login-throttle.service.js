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
var LoginThrottleService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.LoginThrottleService = void 0;
const common_1 = require("@nestjs/common");
const redis_1 = require("../../redis");
const KEY_PREFIX = 'system:iam:login-throttle:';
const FAILURES_SUFFIX = ':failures';
const LOCKED_SUFFIX = ':locked';
/**
 * Redis-backed login throttle: per-username failed attempt tracking.
 * - 5 consecutive failures → account locked for 15 minutes
 * - Successful login resets the counter
 * - Entries auto-expire via Redis TTL
 */
let LoginThrottleService = LoginThrottleService_1 = class LoginThrottleService {
    redis;
    logger = new common_1.Logger(LoginThrottleService_1.name);
    /** Max consecutive failures before locking */
    maxAttempts = 5;
    /** Lock duration in seconds (15 minutes) */
    lockDurationSeconds = 15 * 60;
    /** Failures TTL in seconds (30 minutes, longer than lock duration) */
    failuresTtlSeconds = 30 * 60;
    constructor(redis) {
        this.redis = redis;
    }
    /**
     * Check if account is currently locked.
     * Returns { locked: false } or { locked: true, remainingSeconds }
     */
    async isLocked(username) {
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
        }
        catch {
            this.logger.warn('Redis 连接异常，登录限流检查降级：视为未锁定', {
                username,
            });
            return { locked: false };
        }
    }
    /**
     * Record a failed login attempt. Returns remaining attempts before lock.
     */
    async recordFailure(username) {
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
        }
        catch {
            this.logger.warn('Redis 连接异常，登录失败记录降级：不记录失败次数', {
                username,
            });
            return { remainingAttempts: this.maxAttempts, locked: false };
        }
    }
    /**
     * Reset attempt counter on successful login.
     */
    async recordSuccess(username) {
        const failuresKey = this.buildFailuresKey(username);
        const lockedKey = this.buildLockedKey(username);
        try {
            const pipeline = this.redis.pipeline();
            pipeline.del(failuresKey);
            pipeline.del(lockedKey);
            await pipeline.exec();
        }
        catch {
            this.logger.warn('Redis 连接异常，登录成功记录降级：不清除失败记录', {
                username,
            });
        }
    }
    buildFailuresKey(username) {
        return `${KEY_PREFIX}${username}${FAILURES_SUFFIX}`;
    }
    buildLockedKey(username) {
        return `${KEY_PREFIX}${username}${LOCKED_SUFFIX}`;
    }
};
exports.LoginThrottleService = LoginThrottleService;
exports.LoginThrottleService = LoginThrottleService = LoginThrottleService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, common_1.Inject)(redis_1.REDIS_CLIENT)),
    __metadata("design:paramtypes", [Function])
], LoginThrottleService);
//# sourceMappingURL=login-throttle.service.js.map