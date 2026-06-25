/**
 * Gate 执行器单元测试
 *
 * 覆盖：
 *   - AutoGateExecutor：无条件自动通过
 *   - ConditionGateExecutor：条件满足通过（Phase 0 占位实现直接通过）
 *   - ApprovalGateExecutor：发起审批返回 PENDING
 *   - OperatorGateExecutor：操作人直接通过
 *   - SystemGateExecutor / TimeoutGateExecutor：占位实现直接通过
 */
import { describe, it, expect, vi } from 'vitest';
import { AutoGateExecutor } from '../src/gates/auto.gate';
import { ConditionGateExecutor } from '../src/gates/condition.gate';
import { ApprovalGateExecutor } from '../src/gates/approval.gate';
import { OperatorGateExecutor } from '../src/gates/operator.gate';
import { SystemGateExecutor } from '../src/gates/system.gate';
import { TimeoutGateExecutor } from '../src/gates/timeout.gate';
import type { GateContext } from '../src/lifecycle-definition.interface';
import { WORKFLOW_PROVIDER } from '../src/contracts/workflow.provider';
import type { LifecycleDefinition } from '@pane-mdg/shared';

// ─── 测试用 GateContext 工厂 ─────────────────────────────────────

function makeGateContext(overrides?: Partial<GateContext>): GateContext {
  return {
    definition: {
      entityType: 'ITEM',
      statusField: 'publishStatus',
      states: { DRAFT: { label: '草稿' } },
      transitions: [],
    } satisfies LifecycleDefinition,
    entityId: 'item-001',
    tenantId: 'tenant-001',
    operatorId: 'user-001',
    gate: { type: 'OPERATOR' },
    ...overrides,
  };
}

// ─── 测试 ────────────────────────────────────────────────────────

describe('Gate 执行器', () => {
  // ── AutoGateExecutor ────────────────────────────────────────────

  describe('AutoGateExecutor — 自动门控', () => {
    it('无条件通过，返回 status=PASSED', async () => {
      const executor = new AutoGateExecutor();
      const context = makeGateContext({ gate: { type: 'AUTO' } });

      const result = await executor.execute(context);

      expect(result.status).toBe('PASSED');
      expect(result.flowInstanceId).toBeUndefined();
    });
  });

  // ── ConditionGateExecutor ───────────────────────────────────────

  describe('ConditionGateExecutor — 条件门控', () => {
    it('Phase 0 占位实现：无条件直接通过', async () => {
      const executor = new ConditionGateExecutor();
      const context = makeGateContext({
        gate: { type: 'CONDITION', config: { expression: { '==': [1, 1] } } },
        variables: { amount: 100 },
      });

      const result = await executor.execute(context);

      expect(result.status).toBe('PASSED');
    });
  });

  // ── ApprovalGateExecutor ────────────────────────────────────────

  describe('ApprovalGateExecutor — 审批门控', () => {
    it('调用 WorkflowProvider 发起审批，返回 PENDING', async () => {
      const workflowMock = {
        startApproval: vi.fn().mockResolvedValue({ instanceId: 'flow-instance-001' }),
        getApprovalStatus: vi.fn(),
      };

      const executor = new ApprovalGateExecutor(workflowMock as never);
      const context = makeGateContext({
        gate: { type: 'APPROVAL', config: { flowCode: 'item-approval' } },
      });

      const result = await executor.execute(context);

      expect(result.status).toBe('PENDING');
      expect(result.flowInstanceId).toBe('flow-instance-001');
      expect(workflowMock.startApproval).toHaveBeenCalledWith(
        'tenant-001',
        expect.objectContaining({
          flowCode: 'item-approval',
          businessType: 'ITEM',
          businessId: 'item-001',
          initiatorId: 'user-001',
        }),
      );
    });

    it('gate.config 无 flowCode 时降级使用 entityType.toLowerCase()', async () => {
      const workflowMock = {
        startApproval: vi.fn().mockResolvedValue({ instanceId: 'flow-002' }),
        getApprovalStatus: vi.fn(),
      };

      const executor = new ApprovalGateExecutor(workflowMock as never);
      const context = makeGateContext({
        gate: { type: 'APPROVAL' },
      });

      await executor.execute(context);

      expect(workflowMock.startApproval).toHaveBeenCalledWith(
        'tenant-001',
        expect.objectContaining({
          flowCode: 'item',
        }),
      );
    });

    it('variables.flowCode 优先级高于 gate.config.flowCode', async () => {
      const workflowMock = {
        startApproval: vi.fn().mockResolvedValue({ instanceId: 'flow-003' }),
        getApprovalStatus: vi.fn(),
      };

      const executor = new ApprovalGateExecutor(workflowMock as never);
      const context = makeGateContext({
        gate: { type: 'APPROVAL', config: { flowCode: 'item-approval' } },
        variables: { flowCode: 'custom-flow' },
      });

      await executor.execute(context);

      expect(workflowMock.startApproval).toHaveBeenCalledWith(
        'tenant-001',
        expect.objectContaining({
          flowCode: 'custom-flow',
        }),
      );
    });
  });

  // ── OperatorGateExecutor ────────────────────────────────────────

  describe('OperatorGateExecutor — 操作人门控', () => {
    it('权限由外层校验，Gate 直接返回 PASSED', async () => {
      const executor = new OperatorGateExecutor();
      const context = makeGateContext({ gate: { type: 'OPERATOR' } });

      const result = await executor.execute(context);

      expect(result.status).toBe('PASSED');
    });
  });

  // ── SystemGateExecutor ──────────────────────────────────────────

  describe('SystemGateExecutor — 系统门控', () => {
    it('Phase 0 占位实现：直接通过', async () => {
      const executor = new SystemGateExecutor();
      const context = makeGateContext({ gate: { type: 'SYSTEM' } });

      const result = await executor.execute(context);

      expect(result.status).toBe('PASSED');
    });
  });

  // ── TimeoutGateExecutor ─────────────────────────────────────────

  describe('TimeoutGateExecutor — 超时门控', () => {
    it('Phase 0 占位实现：直接通过', async () => {
      const executor = new TimeoutGateExecutor();
      const context = makeGateContext({ gate: { type: 'TIMEOUT' } });

      const result = await executor.execute(context);

      expect(result.status).toBe('PASSED');
    });
  });
});
