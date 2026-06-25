'use client';

import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { entityChangeBus, type InvalidationRule } from '../lib/entity-change-bus';

/**
 * Declarative hook that subscribes to entity change events and
 * automatically invalidates the specified React Query keys.
 *
 * Uses a stable subscription pattern: subscribes once on mount,
 * reads the latest rules from a ref inside the listener to avoid
 * teardown/setup cycles on every render.
 *
 * @example
 * ```tsx
 * useEntitySubscription([
 *   {
 *     trigger: { entityType: 'optimization-schemes' },
 *     invalidate: [['optimization-schemes']],
 *   },
 * ]);
 * ```
 */
export function useEntitySubscription(rules: InvalidationRule[]): void {
  const queryClient = useQueryClient();
  const rulesRef = useRef(rules);

  // Always keep rulesRef up-to-date without triggering effect re-run
  rulesRef.current = rules;

  useEffect(() => {
    // Subscribe once using onAny, filter events against rulesRef.current
    // This avoids re-subscription when the inline rules array recreates.
    const unsub = entityChangeBus.onAny((event) => {
      const currentRules = rulesRef.current;
      for (const rule of currentRules) {
        if (rule.trigger.entityType !== event.entityType) continue;
        if (rule.trigger.actions && !rule.trigger.actions.includes(event.action)) continue;
        for (const queryKey of rule.invalidate) {
          queryClient.invalidateQueries({ queryKey });
        }
      }
    });
    return unsub;
    // queryClient is stable (singleton from context), so this only runs on mount/unmount
  }, [queryClient]); // queryClient is stable singleton
}
