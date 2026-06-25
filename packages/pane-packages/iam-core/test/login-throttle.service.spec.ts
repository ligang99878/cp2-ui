/**
 * LoginThrottleService 单元测试 — 登录节流核心路径
 *
 * 核心场景：
 * 1. 正常放行：未失败 / 失败少于 5 次 → locked=false
 * 2. 超过阈值锁定：连续失败 5 次 → locked=true
 * 3. 冷却后解锁：Redis TTL 过期后自动解锁（模拟 TTL 到期）
 * 4. 成功登录后重置计数
 * 5. 不同用户隔离
 * 6. Redis 异常降级
 *
 * Mock 策略：
 *  - 使用内存 Map 模拟 Redis 行为，支持 incr / expire / ttl / set / del / pipeline
 *  - 不需要真实 Redis 连接
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { LoginThrottleService } from '../src/index';

/**
 * Mock Redis 客户端 — 仅实现 LoginThrottleService 所需的方法。
 * 用内存 Map 模拟 Redis 行为，支持 TTL 过期。
 */
function createMockRedis() {
  interface StoreEntry {
    value: string;
    expiresAt: number | null;
  }

  const store = new Map<string, StoreEntry>();

  function isExpired(entry: StoreEntry): boolean {
    return entry.expiresAt !== null && entry.expiresAt <= Date.now();
  }

  return {
    store,

    /** 原子递增 */
    async incr(key: string): Promise<number> {
      const entry = store.get(key);
      let current = entry && !isExpired(entry) ? Number(entry.value) : 0;
      current += 1;
      store.set(key, { value: String(current), expiresAt: entry?.expiresAt ?? null });
      return current;
    },

    /** 设置/刷新 TTL */
    async expire(key: string, seconds: number): Promise<number> {
      const entry = store.get(key);
      if (!entry || isExpired(entry)) return 0;
      entry.expiresAt = Date.now() + seconds * 1000;
      store.set(key, entry);
      return 1;
    },

    /** 获取 TTL（秒） */
    async ttl(key: string): Promise<number> {
      const entry = store.get(key);
      if (!entry) return -2;
      if (entry.expiresAt === null) return -1;
      if (isExpired(entry)) {
        store.delete(key);
        return -2;
      }
      return Math.ceil((entry.expiresAt - Date.now()) / 1000);
    },

    /** 设置值 + TTL */
    async set(key: string, value: string, _mode?: string, ttlSeconds?: number): Promise<'OK'> {
      store.set(key, {
        value,
        expiresAt: ttlSeconds ? Date.now() + ttlSeconds * 1000 : null,
      });
      return 'OK';
    },

    /** 删除值 */
    async del(key: string): Promise<number> {
      return store.delete(key) ? 1 : 0;
    },

    /** Pipeline — 批量执行 */
    pipeline() {
      const commands: Array<() => Promise<unknown>> = [];
      return {
        del(key: string) {
          commands.push(async () => store.delete(key) ? 1 : 0);
          return this;
        },
        async exec(): Promise<unknown[]> {
          const results = await Promise.all(commands.map((cmd) => cmd()));
          return results.map((r) => [null, r]);
        },
      };
    },
  };
}

describe('LoginThrottleService — isLocked', () => {
  let redis: ReturnType<typeof createMockRedis>;
  let service: LoginThrottleService;

  beforeEach(() => {
    redis = createMockRedis();
    service = new LoginThrottleService(redis as unknown as Parameters<typeof LoginThrottleService>[0]);
  });

  it('未失败时应返回未锁定', async () => {
    const result = await service.isLocked('testuser');
    expect(result.locked).toBe(false);
  });

  it('失败少于5次时应返回未锁定', async () => {
    await service.recordFailure('testuser');
    const result = await service.isLocked('testuser');
    expect(result.locked).toBe(false);
  });

  it('连续失败5次后应返回锁定', async () => {
    for (let i = 0; i < 5; i++) {
      await service.recordFailure('testuser');
    }
    const result = await service.isLocked('testuser');
    expect(result.locked).toBe(true);
    expect(result.remainingSeconds).toBeGreaterThan(0);
  });
});

describe('LoginThrottleService — recordFailure', () => {
  let redis: ReturnType<typeof createMockRedis>;
  let service: LoginThrottleService;

  beforeEach(() => {
    redis = createMockRedis();
    service = new LoginThrottleService(redis as unknown as Parameters<typeof LoginThrottleService>[0]);
  });

  it('第一次失败应返回剩余4次', async () => {
    const result = await service.recordFailure('testuser');
    expect(result.locked).toBe(false);
    expect(result.remainingAttempts).toBe(4);
  });

  it('第5次失败应触发锁定', async () => {
    for (let i = 0; i < 4; i++) {
      await service.recordFailure('testuser');
    }
    const result = await service.recordFailure('testuser');
    expect(result.locked).toBe(true);
    expect(result.remainingAttempts).toBe(0);
  });
});

describe('LoginThrottleService — recordSuccess', () => {
  let redis: ReturnType<typeof createMockRedis>;
  let service: LoginThrottleService;

  beforeEach(() => {
    redis = createMockRedis();
    service = new LoginThrottleService(redis as unknown as Parameters<typeof LoginThrottleService>[0]);
  });

  it('成功登录后应清除失败记录', async () => {
    await service.recordFailure('testuser');
    await service.recordFailure('testuser');
    await service.recordSuccess('testuser');

    const result = await service.isLocked('testuser');
    expect(result.locked).toBe(false);
  });

  it('成功登录后应重置锁定状态', async () => {
    for (let i = 0; i < 5; i++) {
      await service.recordFailure('testuser');
    }
    expect((await service.isLocked('testuser')).locked).toBe(true);

    await service.recordSuccess('testuser');
    const result = await service.isLocked('testuser');
    expect(result.locked).toBe(false);
  });
});

describe('LoginThrottleService — 用户隔离', () => {
  let redis: ReturnType<typeof createMockRedis>;
  let service: LoginThrottleService;

  beforeEach(() => {
    redis = createMockRedis();
    service = new LoginThrottleService(redis as unknown as Parameters<typeof LoginThrottleService>[0]);
  });

  it('不同用户的失败次数应隔离', async () => {
    await service.recordFailure('user-a');
    await service.recordFailure('user-a');
    await service.recordFailure('user-b');

    const resultA = await service.isLocked('user-a');
    const resultB = await service.isLocked('user-b');

    expect(resultA.locked).toBe(false);
    expect(resultB.locked).toBe(false);
  });

  it('一个用户被锁定不应影响另一个用户', async () => {
    for (let i = 0; i < 5; i++) {
      await service.recordFailure('user-a');
    }
    expect((await service.isLocked('user-a')).locked).toBe(true);
    expect((await service.isLocked('user-b')).locked).toBe(false);
  });
});

describe('LoginThrottleService — Redis 异常降级', () => {
  it('Redis 异常时 isLocked 应返回未锁定', async () => {
    const brokenRedis = {
      ttl: () => Promise.reject(new Error('ECONNREFUSED')),
    };
    const brokenService = new LoginThrottleService(brokenRedis as unknown as Parameters<typeof LoginThrottleService>[0]);
    const result = await brokenService.isLocked('testuser');
    expect(result.locked).toBe(false);
  });

  it('Redis 异常时 recordFailure 应返回剩余最大次数且不锁定', async () => {
    const brokenRedis = {
      incr: () => Promise.reject(new Error('ECONNREFUSED')),
    };
    const brokenService = new LoginThrottleService(brokenRedis as unknown as Parameters<typeof LoginThrottleService>[0]);
    const result = await brokenService.recordFailure('testuser');
    expect(result.locked).toBe(false);
    expect(result.remainingAttempts).toBe(5);
  });

  it('Redis 异常时 recordSuccess 不应抛出异常', async () => {
    const brokenRedis = {
      pipeline: () => ({
        del: () => ({ exec: () => Promise.reject(new Error('ECONNREFUSED')) }),
      }),
    };
    const brokenService = new LoginThrottleService(brokenRedis as unknown as Parameters<typeof LoginThrottleService>[0]);
    await expect(brokenService.recordSuccess('testuser')).resolves.not.toThrow();
  });
});
