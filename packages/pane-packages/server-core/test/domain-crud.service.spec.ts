/**
 * DomainCrudService 单元测试
 *
 * 覆盖核心路径：
 * - 分页参数校验（page/pageSize 边界值）
 * - 软删除过滤
 * - 模糊搜索构建
 * - 排序构建（白名单降级）
 * - 全量模式硬上限 2000
 * - countOnly 模式
 * - findById 存在/不存在
 * - create 编码唯一性校验
 * - 租户过滤（含自定义 tenantField）
 * - filters 参数透传
 * - publishStatus 过滤
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { DomainCrudService, PublishStatus } from '../src/crud/domain-crud.service';
import { TenantContextService } from '../src/tenant/tenant-context.service';
import type { DomainConfig } from '../src/crud/domain-config';
import { PLATFORM_TENANT_ID } from '../src/constants/platform-tenant';
import {
  EntityNotFoundException,
  DuplicateCodeException,
} from '../src/crud/domain-errors';

// ─── 固定常量 ──────────────────────────────────────────────────────────

const TEST_TENANT_ID = '01H5D3RKCXSJWZJ4F8KQHBZT5N';

/** 最简 DomainConfig（无生命周期、无软删除、无扩展） */
const SIMPLE_CONFIG: DomainConfig = {
  model: 'unitOfMeasure',
  entityType: 'UnitOfMeasure',
  displayName: '计量单位',
  lifecycle: false,
  softDelete: false,
  extensions: false,
  searchFields: ['code', 'name'],
};

/** 带 softDelete 的 DomainConfig */
const SOFT_DELETE_CONFIG: DomainConfig = {
  model: 'material',
  entityType: 'Material',
  displayName: '物料',
  lifecycle: true,
  softDelete: true,
  extensions: true,
  searchFields: ['code', 'name'],
};

// ─── Mock 工厂 ────────────────────────────────────────────────────────

/** 创建单个 delegate mock */
function createDelegateMock() {
  return {
    findMany: vi.fn<Promise<unknown[]>, [Record<string, unknown>]>().mockResolvedValue([]),
    findFirst: vi.fn<Promise<unknown | null>, [Record<string, unknown>]>().mockResolvedValue(null),
    count: vi.fn<Promise<number>, [Record<string, unknown>]>().mockResolvedValue(0),
    create: vi.fn<Promise<unknown>, [Record<string, unknown>]>().mockResolvedValue({}),
    update: vi.fn<Promise<unknown>, [Record<string, unknown>]>().mockResolvedValue({}),
    delete: vi.fn<Promise<unknown>, [Record<string, unknown>]>().mockResolvedValue({}),
    createMany: vi.fn<Promise<{ count: number }>, [{ data: unknown[]; skipDuplicates?: boolean }]>().mockResolvedValue({ count: 0 }),
    deleteMany: vi.fn<Promise<{ count: number }>, [{ where: Record<string, unknown> }]>().mockResolvedValue({ count: 0 }),
    upsert: vi.fn<Promise<unknown>, [Record<string, unknown>]>().mockResolvedValue({}),
  };
}

type DelegateMock = ReturnType<typeof createDelegateMock>;

/** 创建模拟的 PrismaService，同时注册 unitOfMeasure 和 material 两个模型 */
function createPrismaMock() {
  const unitOfMeasure = createDelegateMock();
  const material = createDelegateMock();

  const prisma = {
    unitOfMeasure,
    material,
    $transaction: vi.fn<Promise<unknown>, [(tx: unknown) => Promise<unknown>]>().mockImplementation(
      async (fn: (tx: unknown) => Promise<unknown>) => fn(prisma),
    ),
  };

  return { prisma, unitOfMeasure, material };
}

/** 根据 DomainConfig 获取对应的 delegate mock */
function getDelegateForConfig(
  mock: ReturnType<typeof createPrismaMock>,
  config: DomainConfig,
): DelegateMock {
  if (config.model === 'material') return mock.material;
  return mock.unitOfMeasure;
}

// ─── 测试主体 ──────────────────────────────────────────────────────────

describe('DomainCrudService — 分页参数校验', () => {
  let service: DomainCrudService;
  let mock: ReturnType<typeof createPrismaMock>;
  let tenantCtx: TenantContextService;

  beforeEach(() => {
    mock = createPrismaMock();
    tenantCtx = new TenantContextService();
    service = new DomainCrudService(mock.prisma as never, tenantCtx);
  });

  it('默认分页 — page=1, pageSize=20', async () => {
    await tenantCtx.run(TEST_TENANT_ID, async () => {
      await service.findAll(SIMPLE_CONFIG);
    });

    const findManyCall = mock.unitOfMeasure.findMany.mock.calls[0]?.[0];
    expect(findManyCall?.skip).toBe(0);
    expect(findManyCall?.take).toBe(20);
  });

  it('自定义分页 — page=3, pageSize=50', async () => {
    await tenantCtx.run(TEST_TENANT_ID, async () => {
      await service.findAll(SIMPLE_CONFIG, { page: 3, pageSize: 50 });
    });

    const findManyCall = mock.unitOfMeasure.findMany.mock.calls[0]?.[0];
    expect(findManyCall?.skip).toBe(100); // (3-1)*50
    expect(findManyCall?.take).toBe(50);
  });

  it('pageSize 超过 200 时应截断为 200', async () => {
    await tenantCtx.run(TEST_TENANT_ID, async () => {
      await service.findAll(SIMPLE_CONFIG, { page: 1, pageSize: 999 });
    });

    const findManyCall = mock.unitOfMeasure.findMany.mock.calls[0]?.[0];
    expect(findManyCall?.take).toBe(200);
  });

  it('page=0 时应修正为 1', async () => {
    await tenantCtx.run(TEST_TENANT_ID, async () => {
      await service.findAll(SIMPLE_CONFIG, { page: 0, pageSize: 10 });
    });

    const findManyCall = mock.unitOfMeasure.findMany.mock.calls[0]?.[0];
    expect(findManyCall?.skip).toBe(0); // (1-1)*10
    expect(findManyCall?.take).toBe(10);
  });

  it('pageSize=0 时应修正为 1', async () => {
    await tenantCtx.run(TEST_TENANT_ID, async () => {
      await service.findAll(SIMPLE_CONFIG, { page: 1, pageSize: 0 });
    });

    const findManyCall = mock.unitOfMeasure.findMany.mock.calls[0]?.[0];
    expect(findManyCall?.take).toBe(1);
  });
});

describe('DomainCrudService — 全量模式（all=true）硬上限', () => {
  let mock: ReturnType<typeof createPrismaMock>;
  let service: DomainCrudService;
  let tenantCtx: TenantContextService;

  beforeEach(() => {
    mock = createPrismaMock();
    tenantCtx = new TenantContextService();
    service = new DomainCrudService(mock.prisma as never, tenantCtx);
  });

  it('all=true 时 take 应为 2000', async () => {
    await tenantCtx.run(TEST_TENANT_ID, async () => {
      await service.findAll(SIMPLE_CONFIG, { all: true });
    });

    const findManyCall = mock.unitOfMeasure.findMany.mock.calls[0]?.[0];
    expect(findManyCall?.take).toBe(2000);
    expect(findManyCall?.skip).toBe(0);
  });
});

describe('DomainCrudService — countOnly 模式', () => {
  let mock: ReturnType<typeof createPrismaMock>;
  let service: DomainCrudService;
  let tenantCtx: TenantContextService;

  beforeEach(() => {
    mock = createPrismaMock();
    tenantCtx = new TenantContextService();
    service = new DomainCrudService(mock.prisma as never, tenantCtx);
  });

  it('countOnly=true 时只调用 count，不调用 findMany', async () => {
    mock.unitOfMeasure.count.mockResolvedValue(42);

    const result = await tenantCtx.run(TEST_TENANT_ID, async () =>
      service.findAll(SIMPLE_CONFIG, { countOnly: true }),
    );

    expect(mock.unitOfMeasure.findMany).not.toHaveBeenCalled();
    expect(mock.unitOfMeasure.count).toHaveBeenCalledTimes(1);
    expect(result.data).toEqual([]);
    expect(result.meta.total).toBe(42);
  });
});

describe('DomainCrudService — 软删除过滤', () => {
  let mock: ReturnType<typeof createPrismaMock>;
  let service: DomainCrudService;
  let tenantCtx: TenantContextService;

  beforeEach(() => {
    mock = createPrismaMock();
    tenantCtx = new TenantContextService();
    service = new DomainCrudService(mock.prisma as never, tenantCtx);
  });

  it('softDelete=true 时 WHERE 应包含 deletedAt: null', async () => {
    await tenantCtx.run(TEST_TENANT_ID, async () => {
      await service.findAll(SOFT_DELETE_CONFIG);
    });

    const where = mock.material.findMany.mock.calls[0]?.[0]?.where;
    expect(where?.deletedAt).toBeNull();
  });

  it('softDelete=false 时 WHERE 不应包含 deletedAt', async () => {
    await tenantCtx.run(TEST_TENANT_ID, async () => {
      await service.findAll(SIMPLE_CONFIG);
    });

    const where = mock.unitOfMeasure.findMany.mock.calls[0]?.[0]?.where;
    expect(where).not.toHaveProperty('deletedAt');
  });

  it('findById — softDelete=true 时应附加 deletedAt: null', async () => {
    mock.material.findFirst.mockResolvedValue({ id: 'x', deletedAt: null });

    await tenantCtx.run(TEST_TENANT_ID, async () => {
      await service.findById(SOFT_DELETE_CONFIG, 'x');
    });

    const where = mock.material.findFirst.mock.calls[0]?.[0]?.where;
    expect(where?.deletedAt).toBeNull();
  });
});

describe('DomainCrudService — 模糊搜索构建', () => {
  let mock: ReturnType<typeof createPrismaMock>;
  let service: DomainCrudService;
  let tenantCtx: TenantContextService;

  beforeEach(() => {
    mock = createPrismaMock();
    tenantCtx = new TenantContextService();
    service = new DomainCrudService(mock.prisma as never, tenantCtx);
  });

  it('search 参数应生成 OR 条件，覆盖所有 searchFields', async () => {
    await tenantCtx.run(TEST_TENANT_ID, async () => {
      await service.findAll(SIMPLE_CONFIG, { search: '钢板' });
    });

    const where = mock.unitOfMeasure.findMany.mock.calls[0]?.[0]?.where;
    expect(where?.OR).toBeDefined();
    expect(where?.OR).toHaveLength(SIMPLE_CONFIG.searchFields.length);
    // 每个条件都应包含 contains 和 mode: insensitive
    for (const cond of where?.OR ?? []) {
      const fieldKey = Object.keys(cond)[0];
      expect(cond[fieldKey].contains).toBe('钢板');
      expect(cond[fieldKey].mode).toBe('insensitive');
    }
  });

  it('无 search 参数时不应生成 OR 条件', async () => {
    await tenantCtx.run(TEST_TENANT_ID, async () => {
      await service.findAll(SIMPLE_CONFIG);
    });

    const where = mock.unitOfMeasure.findMany.mock.calls[0]?.[0]?.where;
    expect(where?.OR).toBeUndefined();
  });

  it('searchFields 为空时不应生成 OR 条件（即使有 search 参数）', async () => {
    const noSearchConfig: DomainConfig = {
      ...SIMPLE_CONFIG,
      searchFields: [],
    };

    await tenantCtx.run(TEST_TENANT_ID, async () => {
      await service.findAll(noSearchConfig, { search: 'test' });
    });

    const where = mock.unitOfMeasure.findMany.mock.calls[0]?.[0]?.where;
    expect(where?.OR).toBeUndefined();
  });
});

describe('DomainCrudService — 排序构建', () => {
  let mock: ReturnType<typeof createPrismaMock>;
  let service: DomainCrudService;
  let tenantCtx: TenantContextService;

  beforeEach(() => {
    mock = createPrismaMock();
    tenantCtx = new TenantContextService();
    service = new DomainCrudService(mock.prisma as never, tenantCtx);
  });

  it('默认排序 — createdAt desc', async () => {
    await tenantCtx.run(TEST_TENANT_ID, async () => {
      await service.findAll(SIMPLE_CONFIG);
    });

    const orderBy = mock.unitOfMeasure.findMany.mock.calls[0]?.[0]?.orderBy;
    expect(orderBy).toEqual({ createdAt: 'desc' });
  });

  it('自定义排序 — sortBy=name, sortOrder=asc', async () => {
    await tenantCtx.run(TEST_TENANT_ID, async () => {
      await service.findAll(SIMPLE_CONFIG, { sortBy: 'name', sortOrder: 'asc' });
    });

    const orderBy = mock.unitOfMeasure.findMany.mock.calls[0]?.[0]?.orderBy;
    expect(orderBy).toEqual({ name: 'asc' });
  });

  it('非法排序字段应降级为 defaultSort 或 createdAt', async () => {
    await tenantCtx.run(TEST_TENANT_ID, async () => {
      await service.findAll(SIMPLE_CONFIG, { sortBy: 'dangerousField', sortOrder: 'asc' });
    });

    const orderBy = mock.unitOfMeasure.findMany.mock.calls[0]?.[0]?.orderBy;
    // dangerousField 不在白名单中，应降级为 createdAt
    expect(orderBy).toEqual({ createdAt: 'asc' });
  });
});

describe('DomainCrudService — findById', () => {
  let mock: ReturnType<typeof createPrismaMock>;
  let service: DomainCrudService;
  let tenantCtx: TenantContextService;

  beforeEach(() => {
    mock = createPrismaMock();
    tenantCtx = new TenantContextService();
    service = new DomainCrudService(mock.prisma as never, tenantCtx);
  });

  it('实体存在时应正常返回', async () => {
    const entity = { id: 'abc', code: 'PCS', name: '件' };
    mock.unitOfMeasure.findFirst.mockResolvedValue(entity);

    const result = await tenantCtx.run(TEST_TENANT_ID, async () =>
      service.findById(SIMPLE_CONFIG, 'abc'),
    );

    expect(result).toEqual(entity);
  });

  it('实体不存在时应抛出 EntityNotFoundException', async () => {
    mock.unitOfMeasure.findFirst.mockResolvedValue(null);

    await expect(
      tenantCtx.run(TEST_TENANT_ID, async () =>
        service.findById(SIMPLE_CONFIG, 'not-exist'),
      ),
    ).rejects.toThrow(EntityNotFoundException);
  });
});

describe('DomainCrudService — create 编码唯一性', () => {
  let mock: ReturnType<typeof createPrismaMock>;
  let service: DomainCrudService;
  let tenantCtx: TenantContextService;

  beforeEach(() => {
    mock = createPrismaMock();
    tenantCtx = new TenantContextService();
    service = new DomainCrudService(mock.prisma as never, tenantCtx);
  });

  it('编码重复时应抛出 DuplicateCodeException', async () => {
    // 模拟findFirst返回已存在记录（编码重复）
    mock.unitOfMeasure.findFirst.mockResolvedValue({ id: 'existing-id', code: 'PCS' });

    await expect(
      tenantCtx.run(TEST_TENANT_ID, async () =>
        service.create(SIMPLE_CONFIG, { code: 'PCS', name: '件' }),
      ),
    ).rejects.toThrow(DuplicateCodeException);
  });

  it('编码唯一时正常创建', async () => {
    mock.unitOfMeasure.findFirst.mockResolvedValue(null); // 编码不重复
    mock.unitOfMeasure.create.mockResolvedValue({ id: 'new-id', code: 'PCS', name: '件' });

    const result = await tenantCtx.run(TEST_TENANT_ID, async () =>
      service.create(SIMPLE_CONFIG, { code: 'PCS', name: '件' }),
    );

    expect(result).toBeDefined();
    expect(mock.unitOfMeasure.create).toHaveBeenCalledTimes(1);
  });
});

describe('DomainCrudService — 租户过滤', () => {
  let mock: ReturnType<typeof createPrismaMock>;
  let service: DomainCrudService;
  let tenantCtx: TenantContextService;

  beforeEach(() => {
    mock = createPrismaMock();
    tenantCtx = new TenantContextService();
    service = new DomainCrudService(mock.prisma as never, tenantCtx);
  });

  it('无 ALS 上下文时应降级为 PLATFORM_TENANT_ID', async () => {
    // 不在 tenantCtx.run 中调用，模拟无认证上下文场景
    await service.findAll(SIMPLE_CONFIG);

    const where = mock.unitOfMeasure.findMany.mock.calls[0]?.[0]?.where;
    expect(where?.tenantId).toBe(PLATFORM_TENANT_ID);
  });

  it('有 ALS 上下文时应使用当前租户 ID', async () => {
    await tenantCtx.run(TEST_TENANT_ID, async () => {
      await service.findAll(SIMPLE_CONFIG);
    });

    const where = mock.unitOfMeasure.findMany.mock.calls[0]?.[0]?.where;
    expect(where?.tenantId).toBe(TEST_TENANT_ID);
  });

  it('自定义 tenantField 时 WHERE 应使用该字段名', async () => {
    const config: DomainConfig = { ...SIMPLE_CONFIG, tenantField: 'tenantCode' };

    await tenantCtx.run(TEST_TENANT_ID, async () => {
      await service.findAll(config);
    });

    const where = mock.unitOfMeasure.findMany.mock.calls[0]?.[0]?.where;
    expect(where?.tenantCode).toBe(TEST_TENANT_ID);
    expect(where).not.toHaveProperty('tenantId');
  });
});

describe('DomainCrudService — filters 参数透传', () => {
  let mock: ReturnType<typeof createPrismaMock>;
  let service: DomainCrudService;
  let tenantCtx: TenantContextService;

  beforeEach(() => {
    mock = createPrismaMock();
    tenantCtx = new TenantContextService();
    service = new DomainCrudService(mock.prisma as never, tenantCtx);
  });

  it('额外 filters 应合并到 WHERE 条件中', async () => {
    await tenantCtx.run(TEST_TENANT_ID, async () => {
      await service.findAll(SIMPLE_CONFIG, {
        filters: { isActive: true, category: '长度' },
      });
    });

    const where = mock.unitOfMeasure.findMany.mock.calls[0]?.[0]?.where;
    expect(where?.isActive).toBe(true);
    expect(where?.category).toBe('长度');
  });
});

describe('DomainCrudService — publishStatus 过滤', () => {
  let mock: ReturnType<typeof createPrismaMock>;
  let service: DomainCrudService;
  let tenantCtx: TenantContextService;

  beforeEach(() => {
    mock = createPrismaMock();
    tenantCtx = new TenantContextService();
    service = new DomainCrudService(mock.prisma as never, tenantCtx);
  });

  it('lifecycle 域 + publishStatus 参数时应附加到 WHERE', async () => {
    await tenantCtx.run(TEST_TENANT_ID, async () => {
      await service.findAll(SOFT_DELETE_CONFIG, { publishStatus: 'PUBLISHED' as PublishStatus });
    });

    const where = mock.material.findMany.mock.calls[0]?.[0]?.where;
    expect(where?.publishStatus).toBe('PUBLISHED');
  });

  it('非 lifecycle 域应忽略 publishStatus 参数', async () => {
    await tenantCtx.run(TEST_TENANT_ID, async () => {
      await service.findAll(SIMPLE_CONFIG, { publishStatus: 'PUBLISHED' as PublishStatus });
    });

    const where = mock.unitOfMeasure.findMany.mock.calls[0]?.[0]?.where;
    expect(where).not.toHaveProperty('publishStatus');
  });
});
