/**
 * LifecycleService 单元测试
 *
 * 覆盖核心路径：
 *   - transition()：正常转换、无效转换拒绝、Gate 前置条件校验
 *   - getAvailableTransitions()：当前状态可用操作列表
 *   - completeGate()：Gate 完成后推进状态 / 未全部完成时保持
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import type { LifecycleDefinition, GateType } from '@pane-mdg/shared';
import type { GateExecutor, GateContext, GateResult } from '../src/lifecycle-definition.interface';
import { LifecycleService, LIFECYCLE_EVENTS } from '../src/lifecycle.service';
import { LifecycleRegistry } from '../src/lifecycle-registry';

/** 等待 setImmediate 回调执行完毕（LifecycleService.emitEvent 通过 setImmediate 异步派发） */
async function flushSetImmediate(): Promise<void> {
  await new Promise<void>((resolve) => setImmediate(resolve));
}

// ─── 测试用 LifecycleDefinition 工厂 ─────────────────────────────

/** 构造一个 ITEM 实体类型的生命周期定义（DRAFT → SUBMITTED → APPROVED / REJECTED） */
function makeItemDefinition(): LifecycleDefinition {
  return {
    entityType: 'ITEM',
    statusField: 'publishStatus',
    states: {
      DRAFT: { label: '草稿' },
      SUBMITTED: { label: '已提交' },
      APPROVED: { label: '已审批' },
      REJECTED: { label: '已驳回' },
    },
    transitions: [
      {
        trigger: 'SUBMIT',
        from: 'DRAFT',
        to: 'SUBMITTED',
        gate: { type: 'OPERATOR' },
        label: '提交',
      },
      {
        trigger: 'APPROVE',
        from: 'SUBMITTED',
        to: 'APPROVED',
        gate: { type: 'APPROVAL', config: { flowCode: 'item-approval' } },
        label: '审批',
      },
      {
        trigger: 'REJECT',
        from: 'SUBMITTED',
        to: 'REJECTED',
        gate: { type: 'APPROVAL', config: { flowCode: 'item-approval' } },
        label: '驳回',
      },
      {
        trigger: 'APPROVED',
        from: 'SUBMITTED',
        to: 'APPROVED',
        gate: { type: 'AUTO' },
        label: '审批通过（自动）',
      },
      {
        trigger: 'REJECTED',
        from: 'SUBMITTED',
        to: 'REJECTED',
        gate: { type: 'AUTO' },
        label: '审批驳回（自动）',
      },
      {
        trigger: 'REVERT',
        from: ['APPROVED', 'REJECTED'],
        to: 'DRAFT',
        gate: { type: 'OPERATOR' },
        label: '撤回',
      },
      {
        trigger: 'CONDITIONAL_SUBMIT',
        from: 'DRAFT',
        to: 'SUBMITTED',
        gate: { type: 'CONDITION', config: { expression: { '==': [1, 1] } } },
        label: '条件提交',
      },
    ],
  };
}

const TENANT_ID = 'tenant-001';
const ENTITY_ID = 'item-001';
const OPERATOR_ID = 'user-001';

// ─── Mock 工厂 ───────────────────────────────────────────────────

/** 创建 GateExecutor mock：默认返回 PASSED */
function makeGateExecutor(result: GateResult = { status: 'PASSED' }): GateExecutor {
  return { execute: vi.fn().mockResolvedValue(result) };
}

/** 创建 mock PrismaService（支持动态 model delegate 访问） */
function makePrismaMock() {
  const itemDelegate = {
    findUnique: vi.fn().mockResolvedValue({ id: ENTITY_ID, publishStatus: 'DRAFT' }),
    update: vi.fn().mockResolvedValue({ id: ENTITY_ID, publishStatus: 'SUBMITTED' }),
  };

  const lifecycleEvent = {
    create: vi.fn().mockResolvedValue({ id: 'evt-ulid' }),
  };

  return {
    item: itemDelegate,
    lifecycleEvent,
  };
}

/** 创建 mock TenantContextService */
function makeTenantContextMock() {
  return {
    getCurrentTenantId: vi.fn().mockReturnValue(TENANT_ID),
    run: vi.fn(),
  };
}

/** 创建 mock EventEmitter2 */
function makeEventEmitterMock() {
  return { emit: vi.fn() };
}

/** 构造完整的 GateExecutor 映射 */
function makeGateExecutors(overrides?: Partial<Record<GateType, GateExecutor>>): Record<GateType, GateExecutor> {
  return {
    OPERATOR: makeGateExecutor(),
    APPROVAL: makeGateExecutor({ status: 'PENDING', flowInstanceId: 'flow-001' }),
    AUTO: makeGateExecutor(),
    SYSTEM: makeGateExecutor(),
    TIMEOUT: makeGateExecutor(),
    CONDITION: makeGateExecutor(),
    ...overrides,
  };
}

/** 构造 LifecycleService 实例 */
function makeService(deps?: {
  prisma?: ReturnType<typeof makePrismaMock>;
  tenantContext?: ReturnType<typeof makeTenantContextMock>;
  eventEmitter?: ReturnType<typeof makeEventEmitterMock>;
  gateExecutors?: Record<GateType, GateExecutor>;
  registry?: LifecycleRegistry;
}) {
  const prisma = deps?.prisma ?? makePrismaMock();
  const tenantContext = deps?.tenantContext ?? makeTenantContextMock();
  const eventEmitter = deps?.eventEmitter ?? makeEventEmitterMock();
  const gateExecutors = deps?.gateExecutors ?? makeGateExecutors();
  const registry = deps?.registry ?? new LifecycleRegistry();

  const gateBundle = {
    executors: gateExecutors,
    registry,
  };

  const service = new LifecycleService(
    prisma as never,
    tenantContext as never,
    eventEmitter as never,
    gateBundle as never,
  );

  return { service, prisma, tenantContext, eventEmitter, gateExecutors, registry };
}

// ─── 测试 ────────────────────────────────────────────────────────

describe('LifecycleService', () => {
  let definition: LifecycleDefinition;

  beforeEach(() => {
    definition = makeItemDefinition();
  });

  // ── transition() ────────────────────────────────────────────────

  describe('transition() — 状态转换', () => {
    it('OPERATOR 门控：DRAFT → SUBMITTED 正常转换', async () => {
      const { service, prisma, eventEmitter } = makeService();

      const result = await service.transition({
        definition,
        entityId: ENTITY_ID,
        trigger: 'SUBMIT',
        operatorId: OPERATOR_ID,
        tenantId: TENANT_ID,
      });

      expect(result.success).toBe(true);
      expect(result.fromStatus).toBe('DRAFT');
      expect(result.toStatus).toBe('SUBMITTED');
      expect(result.pending).toBe(false);

      // 数据库状态已更新
      expect(prisma.item.update).toHaveBeenCalledTimes(1);
      const updateCall = prisma.item.update.mock.calls[0]?.[0] as
        { where: { id: string }; data: Record<string, string> } | undefined;
      expect(updateCall?.where).toEqual({ id: ENTITY_ID });
      expect(updateCall?.data.publishStatus).toBe('SUBMITTED');

      // 审计日志已写入
      expect(prisma.lifecycleEvent.create).toHaveBeenCalledTimes(1);

      // 事件已派发（emitEvent 通过 setImmediate 异步派发，需等待下一轮事件循环）
      await flushSetImmediate();
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        LIFECYCLE_EVENTS.TRANSITION_COMPLETED,
        expect.objectContaining({
          entityType: 'ITEM',
          fromStatus: 'DRAFT',
          toStatus: 'SUBMITTED',
          trigger: 'SUBMIT',
        }),
      );
    });

    it('APPROVAL 门控：返回 PENDING 状态', async () => {
      const { service, prisma, eventEmitter } = makeService();
      // 先将实体状态设为 SUBMITTED
      prisma.item.findUnique.mockResolvedValue({
        id: ENTITY_ID,
        publishStatus: 'SUBMITTED',
      });

      const result = await service.transition({
        definition,
        entityId: ENTITY_ID,
        trigger: 'APPROVE',
        operatorId: OPERATOR_ID,
        tenantId: TENANT_ID,
      });

      expect(result.success).toBe(true);
      expect(result.pending).toBe(true);
      expect(result.flowInstanceId).toBe('flow-001');

      // 审计日志已写入
      expect(prisma.lifecycleEvent.create).toHaveBeenCalledTimes(1);

      // 应派发 PENDING 事件而非 COMPLETED
      await flushSetImmediate();
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        LIFECYCLE_EVENTS.TRANSITION_PENDING,
        expect.any(Object),
      );
    });

    it('无效转换：当前状态下不允许的 trigger 应抛 BadRequestException', async () => {
      const { service } = makeService();
      // 实体处于 DRAFT 状态，APPROVE 只能从 SUBMITTED 发起
      prisma: makePrismaMock();

      await expect(
        service.transition({
          definition,
          entityId: ENTITY_ID,
          trigger: 'APPROVE',
          operatorId: OPERATOR_ID,
          tenantId: TENANT_ID,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('实体不存在时应抛 BadRequestException', async () => {
      const { service, prisma } = makeService();
      prisma.item.findUnique.mockResolvedValue(null);

      await expect(
        service.transition({
          definition,
          entityId: 'non-existent-id',
          trigger: 'SUBMIT',
          operatorId: OPERATOR_ID,
          tenantId: TENANT_ID,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('缺少 tenantId 且上下文无租户时应抛 BadRequestException', async () => {
      const tenantContext = makeTenantContextMock();
      tenantContext.getCurrentTenantId.mockReturnValue(undefined);
      const { service } = makeService({ tenantContext });

      await expect(
        service.transition({
          definition,
          entityId: ENTITY_ID,
          trigger: 'SUBMIT',
          operatorId: OPERATOR_ID,
          // 不传 tenantId
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('多源状态：APPROVED 或 REJECTED 下均可 REVERT', async () => {
      const { service, prisma } = makeService();
      // 实体处于 APPROVED 状态
      prisma.item.findUnique.mockResolvedValue({
        id: ENTITY_ID,
        publishStatus: 'APPROVED',
      });

      const result = await service.transition({
        definition,
        entityId: ENTITY_ID,
        trigger: 'REVERT',
        operatorId: OPERATOR_ID,
        tenantId: TENANT_ID,
      });

      expect(result.success).toBe(true);
      expect(result.fromStatus).toBe('APPROVED');
      expect(result.toStatus).toBe('DRAFT');
    });

    it('CONDITION 门控：条件满足时通过', async () => {
      const { service } = makeService();

      const result = await service.transition({
        definition,
        entityId: ENTITY_ID,
        trigger: 'CONDITIONAL_SUBMIT',
        operatorId: OPERATOR_ID,
        tenantId: TENANT_ID,
      });

      expect(result.success).toBe(true);
      expect(result.toStatus).toBe('SUBMITTED');
      expect(result.pending).toBe(false);
    });
  });

  // ── getAvailableTransitions() ───────────────────────────────────

  describe('getAvailableTransitions() — 可用操作列表', () => {
    it('DRAFT 状态下返回 SUBMIT 和 CONDITIONAL_SUBMIT', async () => {
      const { service } = makeService();

      const available = await service.getAvailableTransitions({
        definition,
        entityId: ENTITY_ID,
        currentStatus: 'DRAFT',
        operatorId: OPERATOR_ID,
      });

      const triggers = available.map((t) => t.trigger);
      expect(triggers).toContain('SUBMIT');
      expect(triggers).toContain('CONDITIONAL_SUBMIT');
      // APPROVE 不在 DRAFT 可用列表中
      expect(triggers).not.toContain('APPROVE');
    });

    it('过滤掉 AUTO 类型的转换', async () => {
      const { service } = makeService();

      const available = await service.getAvailableTransitions({
        definition,
        entityId: ENTITY_ID,
        currentStatus: 'SUBMITTED',
        operatorId: OPERATOR_ID,
      });

      const triggers = available.map((t) => t.trigger);
      // AUTO 转换（APPROVED / REJECTED）不应暴露给前端
      expect(triggers).not.toContain('APPROVED');
      expect(triggers).not.toContain('REJECTED');
      // 但 APPROVAL 类型的操作应可见
      expect(triggers).toContain('APPROVE');
      expect(triggers).toContain('REJECT');
    });

    it('APPROVAL 类型操作标记 requiresApproval 为 true', async () => {
      const { service } = makeService();

      const available = await service.getAvailableTransitions({
        definition,
        entityId: ENTITY_ID,
        currentStatus: 'SUBMITTED',
        operatorId: OPERATOR_ID,
      });

      const approveTransition = available.find((t) => t.trigger === 'APPROVE');
      expect(approveTransition?.requiresApproval).toBe(true);
      expect(approveTransition?.gateType).toBe('APPROVAL');
    });
  });

  // ── completeGate() ──────────────────────────────────────────────

  describe('completeGate() — Gate 完成回调', () => {
    it('审批通过后推进状态到 APPROVED', async () => {
      const registry = new LifecycleRegistry();
      registry.register(definition);
      const { service, prisma, eventEmitter } = makeService({ registry });

      // 实体当前处于 SUBMITTED 状态
      prisma.item.findUnique.mockResolvedValue({
        id: ENTITY_ID,
        publishStatus: 'SUBMITTED',
      });
      prisma.item.update.mockResolvedValue({
        id: ENTITY_ID,
        publishStatus: 'APPROVED',
      });

      const result = await service.completeGate({
        entityType: 'ITEM',
        entityId: ENTITY_ID,
        tenantId: TENANT_ID,
        gateResult: 'APPROVED',
        operatorId: OPERATOR_ID,
      });

      expect(result.success).toBe(true);
      expect(result.fromStatus).toBe('SUBMITTED');
      expect(result.toStatus).toBe('APPROVED');
      expect(result.pending).toBe(false);

      // 状态已更新
      expect(prisma.item.update).toHaveBeenCalledTimes(1);

      // 审计日志已写入
      expect(prisma.lifecycleEvent.create).toHaveBeenCalledTimes(1);

      // COMPLETED 事件已派发
      await flushSetImmediate();
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        LIFECYCLE_EVENTS.TRANSITION_COMPLETED,
        expect.objectContaining({ trigger: 'APPROVED' }),
      );
    });

    it('审批驳回后推进状态到 REJECTED', async () => {
      const registry = new LifecycleRegistry();
      registry.register(definition);
      const { service, prisma } = makeService({ registry });

      prisma.item.findUnique.mockResolvedValue({
        id: ENTITY_ID,
        publishStatus: 'SUBMITTED',
      });
      prisma.item.update.mockResolvedValue({
        id: ENTITY_ID,
        publishStatus: 'REJECTED',
      });

      const result = await service.completeGate({
        entityType: 'ITEM',
        entityId: ENTITY_ID,
        tenantId: TENANT_ID,
        gateResult: 'REJECTED',
        operatorId: OPERATOR_ID,
      });

      expect(result.toStatus).toBe('REJECTED');
    });

    it('未注册的实体类型应抛 BadRequestException', async () => {
      const { service } = makeService();

      await expect(
        service.completeGate({
          entityType: 'UNKNOWN_TYPE',
          entityId: ENTITY_ID,
          tenantId: TENANT_ID,
          gateResult: 'APPROVED',
          operatorId: OPERATOR_ID,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('当前状态下无匹配 AUTO 转换时应抛 BadRequestException', async () => {
      const registry = new LifecycleRegistry();
      registry.register(definition);
      const { service, prisma } = makeService({ registry });

      // 实体处于 DRAFT 状态，DRAFT 没有 APPROVED/REJECTED 的 AUTO 转换
      prisma.item.findUnique.mockResolvedValue({
        id: ENTITY_ID,
        publishStatus: 'DRAFT',
      });

      await expect(
        service.completeGate({
          entityType: 'ITEM',
          entityId: ENTITY_ID,
          tenantId: TENANT_ID,
          gateResult: 'APPROVED',
          operatorId: OPERATOR_ID,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });
});
