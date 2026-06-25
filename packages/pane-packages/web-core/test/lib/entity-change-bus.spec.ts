/**
 * entity-change-bus 单元测试（Vitest 版本）
 *
 * 验证实体变更事件总线的核心行为：
 * - emit / on：事件分发与订阅
 * - onAny：全局监听
 * - unsubscribe：取消订阅
 * - emitEntityChange：便捷函数
 * - registerRules：声明式无效化规则
 *
 * 注意：entityChangeBus 是单例，每个测试后必须正确取消订阅。
 */
import { describe, it, expect, vi } from 'vitest';
import { entityChangeBus, emitEntityChange } from '../../src/lib/entity-change-bus';
import type { EntityChangeEvent, InvalidationRule } from '../../src/lib/entity-change-bus';
import type { QueryClient } from '@tanstack/react-query';

// ── Mock QueryClient ────────────────────────────────────────

function createMockQueryClient() {
  return {
    invalidateQueries: vi.fn(),
  } as unknown as QueryClient;
}

// ── 测试 ─────────────────────────────────────────────────────

describe('EntityChangeBus', () => {
  describe('emit / on', () => {
    it('应将事件分发给匹配 entityType 的监听器', () => {
      const listener = vi.fn();
      const unsub = entityChangeBus.on('optimization-schemes', listener);

      emitEntityChange({ entityType: 'optimization-schemes', action: 'dispatched' });

      expect(listener).toHaveBeenCalledTimes(1);
      expect(listener).toHaveBeenCalledWith({
        entityType: 'optimization-schemes',
        action: 'dispatched',
      });

      unsub();
    });

    it('不应将事件分发给不匹配 entityType 的监听器', () => {
      const listener = vi.fn();
      const unsub = entityChangeBus.on('production-orders', listener);

      emitEntityChange({ entityType: 'optimization-schemes', action: 'updated' });

      expect(listener).not.toHaveBeenCalled();
      unsub();
    });

    it('同一 entityType 支持多个监听器', () => {
      const listener1 = vi.fn();
      const listener2 = vi.fn();
      const unsub1 = entityChangeBus.on('racks', listener1);
      const unsub2 = entityChangeBus.on('racks', listener2);

      emitEntityChange({ entityType: 'racks', action: 'created' });

      expect(listener1).toHaveBeenCalledTimes(1);
      expect(listener2).toHaveBeenCalledTimes(1);

      unsub1();
      unsub2();
    });

    it('事件应包含可选的 entityId 和 payload', () => {
      const listener = vi.fn();
      const unsub = entityChangeBus.on('orders', listener);

      const event: EntityChangeEvent = {
        entityType: 'orders',
        action: 'deleted',
        entityId: 'abc-123',
        payload: { reason: 'test' },
      };
      emitEntityChange(event);

      expect(listener).toHaveBeenCalledWith(event);
      unsub();
    });
  });

  describe('unsubscribe', () => {
    it('取消订阅后不应再收到事件', () => {
      const listener = vi.fn();
      const unsub = entityChangeBus.on('schemes', listener);

      unsub();
      emitEntityChange({ entityType: 'schemes', action: 'updated' });

      expect(listener).not.toHaveBeenCalled();
    });

    it('取消单个监听器不应影响其他监听器', () => {
      const listener1 = vi.fn();
      const listener2 = vi.fn();
      const unsub1 = entityChangeBus.on('items', listener1);
      const unsub2 = entityChangeBus.on('items', listener2);

      unsub1();
      emitEntityChange({ entityType: 'items', action: 'created' });

      expect(listener1).not.toHaveBeenCalled();
      expect(listener2).toHaveBeenCalledTimes(1);

      unsub2();
    });
  });

  describe('onAny', () => {
    it('应接收所有 entityType 的事件', () => {
      const listener = vi.fn();
      const unsub = entityChangeBus.onAny(listener);

      emitEntityChange({ entityType: 'type-a', action: 'created' });
      emitEntityChange({ entityType: 'type-b', action: 'deleted' });

      expect(listener).toHaveBeenCalledTimes(2);
      expect(listener).toHaveBeenCalledWith({ entityType: 'type-a', action: 'created' });
      expect(listener).toHaveBeenCalledWith({ entityType: 'type-b', action: 'deleted' });

      unsub();
    });

    it('取消订阅后不应再收到事件', () => {
      const listener = vi.fn();
      const unsub = entityChangeBus.onAny(listener);

      unsub();
      emitEntityChange({ entityType: 'any-type', action: 'updated' });

      expect(listener).not.toHaveBeenCalled();
    });
  });

  describe('registerRules', () => {
    it('匹配规则时应 invalidate 对应 queryKey', () => {
      const qc = createMockQueryClient();
      const rules: InvalidationRule[] = [
        {
          trigger: { entityType: 'optimization-schemes' },
          invalidate: [['optimization-schemes'], ['optimization-results']],
        },
      ];

      const unsub = entityChangeBus.registerRules(qc, rules);
      emitEntityChange({ entityType: 'optimization-schemes', action: 'dispatched' });

      expect(qc.invalidateQueries).toHaveBeenCalledTimes(2);
      expect(qc.invalidateQueries).toHaveBeenCalledWith({ queryKey: ['optimization-schemes'] });
      expect(qc.invalidateQueries).toHaveBeenCalledWith({ queryKey: ['optimization-results'] });

      unsub();
    });

    it('指定 actions 时只匹配对应操作', () => {
      const qc = createMockQueryClient();
      const rules: InvalidationRule[] = [
        {
          trigger: { entityType: 'orders', actions: ['dispatched', 'withdrawn'] },
          invalidate: [['production-records']],
        },
      ];

      const unsub = entityChangeBus.registerRules(qc, rules);

      // 'updated' 不匹配 → 不触发无效化
      emitEntityChange({ entityType: 'orders', action: 'updated' });
      expect(qc.invalidateQueries).not.toHaveBeenCalled();

      // 'dispatched' 匹配 → 触发无效化
      emitEntityChange({ entityType: 'orders', action: 'dispatched' });
      expect(qc.invalidateQueries).toHaveBeenCalledTimes(1);

      unsub();
    });

    it('未指定 actions 时应匹配所有操作', () => {
      const qc = createMockQueryClient();
      const rules: InvalidationRule[] = [
        {
          trigger: { entityType: 'materials' },
          invalidate: [['materials-list']],
        },
      ];

      const unsub = entityChangeBus.registerRules(qc, rules);

      emitEntityChange({ entityType: 'materials', action: 'created' });
      emitEntityChange({ entityType: 'materials', action: 'deleted' });

      expect(qc.invalidateQueries).toHaveBeenCalledTimes(2);
      unsub();
    });

    it('取消注册后不应再触发无效化', () => {
      const qc = createMockQueryClient();
      const rules: InvalidationRule[] = [
        {
          trigger: { entityType: 'test-entity' },
          invalidate: [['test-query']],
        },
      ];

      const unsub = entityChangeBus.registerRules(qc, rules);
      unsub();

      emitEntityChange({ entityType: 'test-entity', action: 'updated' });
      expect(qc.invalidateQueries).not.toHaveBeenCalled();
    });
  });

  describe('emitEntityChange（便捷函数）', () => {
    it('应通过单例触发事件', () => {
      const listener = vi.fn();
      const unsub = entityChangeBus.on('test-convenience', listener);

      emitEntityChange({ entityType: 'test-convenience', action: 'created' });

      expect(listener).toHaveBeenCalledTimes(1);
      unsub();
    });
  });

  describe('无监听器时 emit', () => {
    it('无监听器时 emit 不应抛出异常', () => {
      expect(() => {
        emitEntityChange({ entityType: 'nonexistent-entity', action: 'deleted' });
      }).not.toThrow();
    });
  });
});
