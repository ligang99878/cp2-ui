import { entityChangeBus, emitEntityChange, type EntityChangeEvent, type InvalidationRule } from '../entity-change-bus';
import type { QueryClient } from '@tanstack/react-query';

// ── Mock QueryClient ────────────────────────────────────────────

function createMockQueryClient() {
  return {
    invalidateQueries: jest.fn(),
  } as unknown as QueryClient;
}

// ── Reset bus state between tests ───────────────────────────────

// The bus is a singleton so we need to ensure no leftover listeners between tests.
// We do this by always properly unsubscribing in each test.

describe('EntityChangeBus', () => {
  describe('emit / on', () => {
    it('should deliver events to matching entity type listeners', () => {
      const listener = jest.fn();
      const unsub = entityChangeBus.on('optimization-schemes', listener);

      emitEntityChange({ entityType: 'optimization-schemes', action: 'dispatched' });

      expect(listener).toHaveBeenCalledTimes(1);
      expect(listener).toHaveBeenCalledWith({
        entityType: 'optimization-schemes',
        action: 'dispatched',
      });

      unsub();
    });

    it('should NOT deliver events to listeners of a different entity type', () => {
      const listener = jest.fn();
      const unsub = entityChangeBus.on('production-orders', listener);

      emitEntityChange({ entityType: 'optimization-schemes', action: 'updated' });

      expect(listener).not.toHaveBeenCalled();

      unsub();
    });

    it('should support multiple listeners for the same entity type', () => {
      const listener1 = jest.fn();
      const listener2 = jest.fn();
      const unsub1 = entityChangeBus.on('racks', listener1);
      const unsub2 = entityChangeBus.on('racks', listener2);

      emitEntityChange({ entityType: 'racks', action: 'created' });

      expect(listener1).toHaveBeenCalledTimes(1);
      expect(listener2).toHaveBeenCalledTimes(1);

      unsub1();
      unsub2();
    });

    it('should include optional entityId and payload in the event', () => {
      const listener = jest.fn();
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

  describe('off (unsubscribe)', () => {
    it('should stop delivering events after unsubscribe', () => {
      const listener = jest.fn();
      const unsub = entityChangeBus.on('schemes', listener);

      unsub();
      emitEntityChange({ entityType: 'schemes', action: 'updated' });

      expect(listener).not.toHaveBeenCalled();
    });

    it('should only unsubscribe the specific listener, not others', () => {
      const listener1 = jest.fn();
      const listener2 = jest.fn();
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
    it('should receive events from all entity types', () => {
      const listener = jest.fn();
      const unsub = entityChangeBus.onAny(listener);

      emitEntityChange({ entityType: 'type-a', action: 'created' });
      emitEntityChange({ entityType: 'type-b', action: 'deleted' });

      expect(listener).toHaveBeenCalledTimes(2);
      expect(listener).toHaveBeenCalledWith({ entityType: 'type-a', action: 'created' });
      expect(listener).toHaveBeenCalledWith({ entityType: 'type-b', action: 'deleted' });

      unsub();
    });

    it('should stop after unsubscribe', () => {
      const listener = jest.fn();
      const unsub = entityChangeBus.onAny(listener);

      unsub();
      emitEntityChange({ entityType: 'any-type', action: 'updated' });

      expect(listener).not.toHaveBeenCalled();
    });
  });

  describe('registerRules', () => {
    it('should invalidate matching query keys when event matches rule', () => {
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

    it('should filter by actions when specified', () => {
      const qc = createMockQueryClient();
      const rules: InvalidationRule[] = [
        {
          trigger: { entityType: 'orders', actions: ['dispatched', 'withdrawn'] },
          invalidate: [['production-records']],
        },
      ];

      const unsub = entityChangeBus.registerRules(qc, rules);

      // 'updated' does NOT match → no invalidation
      emitEntityChange({ entityType: 'orders', action: 'updated' });
      expect(qc.invalidateQueries).not.toHaveBeenCalled();

      // 'dispatched' matches → invalidation
      emitEntityChange({ entityType: 'orders', action: 'dispatched' });
      expect(qc.invalidateQueries).toHaveBeenCalledTimes(1);
      expect(qc.invalidateQueries).toHaveBeenCalledWith({ queryKey: ['production-records'] });

      unsub();
    });

    it('should match all actions when actions is not specified', () => {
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
      emitEntityChange({ entityType: 'materials', action: 'any-custom-action' });

      expect(qc.invalidateQueries).toHaveBeenCalledTimes(3);

      unsub();
    });

    it('should not fire after unsubscribe', () => {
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

    it('should support multiple rules for different entity types', () => {
      const qc = createMockQueryClient();
      const rules: InvalidationRule[] = [
        {
          trigger: { entityType: 'schemes', actions: ['dispatched'] },
          invalidate: [['racks']],
        },
        {
          trigger: { entityType: 'racks' },
          invalidate: [['order-pieces']],
        },
      ];

      const unsub = entityChangeBus.registerRules(qc, rules);

      emitEntityChange({ entityType: 'schemes', action: 'dispatched' });
      expect(qc.invalidateQueries).toHaveBeenCalledWith({ queryKey: ['racks'] });

      emitEntityChange({ entityType: 'racks', action: 'created' });
      expect(qc.invalidateQueries).toHaveBeenCalledWith({ queryKey: ['order-pieces'] });

      unsub();
    });
  });

  describe('emit with no listeners', () => {
    it('should not throw when emitting with no listeners registered', () => {
      expect(() => {
        emitEntityChange({ entityType: 'nonexistent-entity', action: 'deleted' });
      }).not.toThrow();
    });
  });
});
