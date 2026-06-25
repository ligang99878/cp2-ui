import type Redis from 'ioredis';
/**
 * Redis-backed login throttle: per-username failed attempt tracking.
 * - 5 consecutive failures → account locked for 15 minutes
 * - Successful login resets the counter
 * - Entries auto-expire via Redis TTL
 */
export declare class LoginThrottleService {
    private readonly redis;
    private readonly logger;
    /** Max consecutive failures before locking */
    private readonly maxAttempts;
    /** Lock duration in seconds (15 minutes) */
    private readonly lockDurationSeconds;
    /** Failures TTL in seconds (30 minutes, longer than lock duration) */
    private readonly failuresTtlSeconds;
    constructor(redis: Redis);
    /**
     * Check if account is currently locked.
     * Returns { locked: false } or { locked: true, remainingSeconds }
     */
    isLocked(username: string): Promise<{
        locked: boolean;
        remainingSeconds?: number;
    }>;
    /**
     * Record a failed login attempt. Returns remaining attempts before lock.
     */
    recordFailure(username: string): Promise<{
        remainingAttempts: number;
        locked: boolean;
    }>;
    /**
     * Reset attempt counter on successful login.
     */
    recordSuccess(username: string): Promise<void>;
    private buildFailuresKey;
    private buildLockedKey;
}
//# sourceMappingURL=login-throttle.service.d.ts.map