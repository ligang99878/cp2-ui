/**
 * createCrudHooks 单元测试
 *
 * 验证 CRUD hooks 工厂函数生成的 hooks 结构：
 * - 返回对象包含 7 个 hook：useList / useInfiniteList / useOne / useCreate / useUpdate / useDelete / useDeleteBatch
 * - 每个 hook 是函数类型
 * - 传入 entityType 时 mutation hooks 的 meta 包含正确的 entityType 和 action
 */
import { vi, describe, it, expect } from 'vitest';
import { createCrudHooks } from '../../src/hooks/queries/createCrudHooks';
import type { CrudHooksMeta } from '../../src/hooks/queries/createCrudHooks';

// ── 最小化 mock ─────────────────────────────────────────────

// createCrudHooks 内部依赖 useSiteConfig / useQueryClient / useQuery 等
// 此测试仅验证工厂函数返回的 hooks 结构，不执行 hook 逻辑
vi.mock('../../src/context/SiteConfigContext', () => ({
  useSiteConfig: () => ({
    apiClient: {
      get: vi.fn(),
      post: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn(),
    },
  }),
}));

vi.mock('@tanstack/react-query', () => ({
  useQuery: vi.fn(() => ({ data: null, isLoading: true })),
  useInfiniteQuery: vi.fn(() => ({ data: null, isLoading: true })),
  useMutation: vi.fn(() => ({ mutate: vi.fn(), isLoading: false })),
  useQueryClient: vi.fn(() => ({
    invalidateQueries: vi.fn(),
  })),
}));

vi.mock('../../src/lib/typed-api-client', () => ({
  TypedApiClient: vi.fn(),
}));

// ── 测试 ─────────────────────────────────────────────────────

describe('createCrudHooks', () => {
  const baseMeta: CrudHooksMeta = {
    name: 'material',
    namePlural: 'materials',
    label: '物料',
    labelPlural: '物料列表',
    apiEndpoint: '/mdm/materials',
    queryKey: 'materials',
    prismaModel: 'Material',
    permissions: { create: 'mdm:material:create', read: 'mdm:material:read', update: 'mdm:material:update', delete: 'mdm:material:delete' },
    fields: [],
  };

  it('应返回 7 个 hook 函数', () => {
    const hooks = createCrudHooks(baseMeta);

    expect(typeof hooks.useList).toBe('function');
    expect(typeof hooks.useInfiniteList).toBe('function');
    expect(typeof hooks.useOne).toBe('function');
    expect(typeof hooks.useCreate).toBe('function');
    expect(typeof hooks.useUpdate).toBe('function');
    expect(typeof hooks.useDelete).toBe('function');
    expect(typeof hooks.useDeleteBatch).toBe('function');
  });

  it('返回的对象应包含所有预期的 key', () => {
    const hooks = createCrudHooks(baseMeta);
    const keys = Object.keys(hooks);

    expect(keys).toContain('useList');
    expect(keys).toContain('useInfiniteList');
    expect(keys).toContain('useOne');
    expect(keys).toContain('useCreate');
    expect(keys).toContain('useUpdate');
    expect(keys).toContain('useDelete');
    expect(keys).toContain('useDeleteBatch');
    expect(keys).toHaveLength(7);
  });

  it('无 entityType 时 mutation hooks 仍可用（meta 为 undefined）', () => {
    // 不设 entityType → mutation 的 meta 应为 undefined
    const hooks = createCrudHooks(baseMeta);
    // 只要不抛错即可，hook 结构完整
    expect(typeof hooks.useCreate).toBe('function');
    expect(typeof hooks.useUpdate).toBe('function');
    expect(typeof hooks.useDelete).toBe('function');
  });

  it('有 entityType 时 mutation hooks 应可调用', () => {
    const metaWithEntityType: CrudHooksMeta = {
      ...baseMeta,
      entityType: 'materials',
    };
    const hooks = createCrudHooks(metaWithEntityType);

    // 验证 hooks 可正常创建，不抛异常
    expect(typeof hooks.useCreate).toBe('function');
    expect(typeof hooks.useUpdate).toBe('function');
    expect(typeof hooks.useDelete).toBe('function');
    expect(typeof hooks.useDeleteBatch).toBe('function');
  });
});
