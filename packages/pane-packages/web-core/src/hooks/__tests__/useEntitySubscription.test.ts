/**
 * Tests for useEntitySubscription hook.
 *
 * Since @testing-library/react is not available in this package,
 * we test the core integration logic by mocking React's useEffect and useQueryClient.
 */
import type { QueryClient } from '@tanstack/react-query';
import { entityChangeBus as _entityChangeBus, emitEntityChange, type InvalidationRule } from '../../lib/entity-change-bus';

// ── Mock React ──────────────────────────────────────────────────

let effectCallback: (() => (() => void) | void) | null = null;

jest.mock('react', () => ({
  useEffect: (cb: () => (() => void) | void, _deps?: unknown[]) => {
    effectCallback = cb;
  },
  useRef: (initial: unknown) => ({ current: initial }),
}));

jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => mockQueryClient,
}));

const mockQueryClient = {
  invalidateQueries: jest.fn(),
} as unknown as QueryClient;

// ── Import after mocks ──────────────────────────────────────────

import { useEntitySubscription } from '../useEntitySubscription';

describe('useEntitySubscription', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    effectCallback = null;
  });

  it('should register rules and invalidate queries on matching events', () => {
    const rules: InvalidationRule[] = [
      {
        trigger: { entityType: 'optimization-schemes' },
        invalidate: [['optimization-schemes']],
      },
    ];

    // Call the hook (registers the useEffect callback)
    useEntitySubscription(rules);

    // Simulate React running the effect
    const cleanup = effectCallback?.();

    // Emit an event
    emitEntityChange({ entityType: 'optimization-schemes', action: 'dispatched' });

    expect(mockQueryClient.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['optimization-schemes'],
    });

    // Cleanup
    if (typeof cleanup === 'function') cleanup();
  });

  it('should unsubscribe when cleanup is called', () => {
    const rules: InvalidationRule[] = [
      {
        trigger: { entityType: 'test-entity' },
        invalidate: [['test-list']],
      },
    ];

    useEntitySubscription(rules);
    const cleanup = effectCallback?.();

    // Cleanup (simulates component unmount)
    if (typeof cleanup === 'function') cleanup();

    // Event after cleanup should NOT trigger invalidation
    emitEntityChange({ entityType: 'test-entity', action: 'updated' });

    expect(mockQueryClient.invalidateQueries).not.toHaveBeenCalled();
  });

  it('should not register if rules array is empty', () => {
    useEntitySubscription([]);
    const cleanup = effectCallback?.();

    emitEntityChange({ entityType: 'anything', action: 'updated' });

    expect(mockQueryClient.invalidateQueries).not.toHaveBeenCalled();

    if (typeof cleanup === 'function') cleanup();
  });

  it('should filter by action when specified in rule', () => {
    const rules: InvalidationRule[] = [
      {
        trigger: { entityType: 'schemes', actions: ['dispatched'] },
        invalidate: [['racks']],
      },
    ];

    useEntitySubscription(rules);
    const cleanup = effectCallback?.();

    // Non-matching action
    emitEntityChange({ entityType: 'schemes', action: 'updated' });
    expect(mockQueryClient.invalidateQueries).not.toHaveBeenCalled();

    // Matching action
    emitEntityChange({ entityType: 'schemes', action: 'dispatched' });
    expect(mockQueryClient.invalidateQueries).toHaveBeenCalledWith({ queryKey: ['racks'] });

    if (typeof cleanup === 'function') cleanup();
  });
});
