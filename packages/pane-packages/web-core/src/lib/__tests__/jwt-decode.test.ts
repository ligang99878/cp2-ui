import { getTokenExpiry, getTokenScope, isTokenExpiringSoon } from '../jwt-decode';

// Helper: build a fake JWT (header.payload.signature)
function buildFakeJwt(payload: Record<string, unknown>): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = btoa(JSON.stringify(payload));
  return `${header}.${body}.fakesignature`;
}

describe('getTokenExpiry', () => {
  it('should return the exp claim from a valid JWT', () => {
    const token = buildFakeJwt({ sub: 'user-1', exp: 1700000000 });
    expect(getTokenExpiry(token)).toBe(1700000000);
  });

  it('should return null when token has fewer than 3 parts', () => {
    expect(getTokenExpiry('only.two')).toBeNull();
    expect(getTokenExpiry('single')).toBeNull();
    expect(getTokenExpiry('')).toBeNull();
  });

  it('should return null when token has more than 3 parts', () => {
    expect(getTokenExpiry('a.b.c.d')).toBeNull();
  });

  it('should return null when payload is not valid base64 JSON', () => {
    expect(getTokenExpiry('header.!!!invalid!!!.sig')).toBeNull();
  });

  it('should return null when exp claim is missing', () => {
    const token = buildFakeJwt({ sub: 'user-1' });
    expect(getTokenExpiry(token)).toBeNull();
  });

  it('should return null when exp claim is not a number', () => {
    const token = buildFakeJwt({ sub: 'user-1', exp: 'not-a-number' });
    expect(getTokenExpiry(token)).toBeNull();
  });
});

describe('isTokenExpiringSoon', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('should return true when token will expire within the threshold', () => {
    const now = Math.floor(Date.now() / 1000);
    const token = buildFakeJwt({ exp: now + 100 }); // expires in 100s
    expect(isTokenExpiringSoon(token, 300)).toBe(true);
  });

  it('should return false when token has plenty of time left', () => {
    const now = Math.floor(Date.now() / 1000);
    const token = buildFakeJwt({ exp: now + 600 }); // expires in 600s
    expect(isTokenExpiringSoon(token, 300)).toBe(false);
  });

  it('should return true when token is already expired', () => {
    const now = Math.floor(Date.now() / 1000);
    const token = buildFakeJwt({ exp: now - 100 }); // expired 100s ago
    expect(isTokenExpiringSoon(token, 300)).toBe(true);
  });

  it('should use default threshold of 300 seconds', () => {
    const now = Math.floor(Date.now() / 1000);
    const tokenSoon = buildFakeJwt({ exp: now + 200 });
    const tokenLater = buildFakeJwt({ exp: now + 400 });
    expect(isTokenExpiringSoon(tokenSoon)).toBe(true);
    expect(isTokenExpiringSoon(tokenLater)).toBe(false);
  });

  it('should return false when token is invalid (no exp)', () => {
    const token = buildFakeJwt({ sub: 'user-1' });
    expect(isTokenExpiringSoon(token)).toBe(false);
  });

  it('should return false for malformed tokens', () => {
    expect(isTokenExpiringSoon('totally.invalid.token')).toBe(false);
  });
});

describe('getTokenScope', () => {
  // 后端 resolveScope() 写入的 'platform' 应被完整透传
  it('should return "platform" when JWT payload scope is platform', () => {
    const token = buildFakeJwt({ sub: 'u1', scope: 'platform' });
    expect(getTokenScope(token)).toBe('platform');
  });

  // 后端 resolveScope() 写入的 'tenant' 应被完整透传
  it('should return "tenant" when JWT payload scope is tenant', () => {
    const token = buildFakeJwt({ sub: 'u1', scope: 'tenant' });
    expect(getTokenScope(token)).toBe('tenant');
  });

  // 后端 resolveScope() 写入的 'partner' 应被完整透传（伙伴域用户）
  it('should return "partner" when JWT payload scope is partner', () => {
    const token = buildFakeJwt({ sub: 'u1', scope: 'partner' });
    expect(getTokenScope(token)).toBe('partner');
  });

  // null/undefined token 的安全退路（SSR 与未登录状态）
  it('should return null when token is null or undefined', () => {
    expect(getTokenScope(null)).toBeNull();
    expect(getTokenScope(undefined)).toBeNull();
    expect(getTokenScope('')).toBeNull();
  });

  // 结构不合法的 token
  it('should return null for malformed tokens', () => {
    expect(getTokenScope('only.two')).toBeNull();
    expect(getTokenScope('a.b.c.d')).toBeNull();
    expect(getTokenScope('header.!!!invalid!!!.sig')).toBeNull();
  });

  // payload 缺少 scope 字段时，不得凭空猜测
  it('should return null when scope claim is missing', () => {
    const token = buildFakeJwt({ sub: 'u1' });
    expect(getTokenScope(token)).toBeNull();
  });

  // scope 值不在白名单内时拒绝返回（防被伪造 token 绕过）
  it('should return null when scope claim is unrecognized', () => {
    const token = buildFakeJwt({ sub: 'u1', scope: 'admin' });
    expect(getTokenScope(token)).toBeNull();
  });
});
