import type { QueryClient, QueryKey } from '@tanstack/react-query';

// ─── Types ────────────────────────────────────────────────────────

/** Describes a data change event emitted after a mutation succeeds. */
export interface EntityChangeEvent {
  /** Entity type identifier, e.g. 'optimization-schemes', 'production-orders' */
  entityType: string;
  /** What happened: 'created' | 'updated' | 'deleted' | 'dispatched' | custom */
  action: string;
  /** Optional: specific entity ID that was changed */
  entityId?: string;
  /** Optional: additional payload data */
  payload?: unknown;
}

/** Declarative rule that maps an entity change trigger to query invalidation. */
export interface InvalidationRule {
  trigger: {
    entityType: string;
    /** If specified, only these actions trigger invalidation. Omit to match all actions. */
    actions?: string[];
  };
  /** Query keys to invalidate when the trigger fires. Each entry is a QueryKey prefix. */
  invalidate: QueryKey[];
}

type Listener = (event: EntityChangeEvent) => void;

// ─── EntityChangeBus Class ────────────────────────────────────────

class EntityChangeBus {
  private listeners = new Map<string, Set<Listener>>();
  private anyListeners = new Set<Listener>();

  /** Emit a data change event. All matching listeners will be invoked synchronously. */
  emit(event: EntityChangeEvent): void {
    const typeListeners = this.listeners.get(event.entityType);
    if (typeListeners) {
      typeListeners.forEach((fn) => fn(event));
    }
    this.anyListeners.forEach((fn) => fn(event));
  }

  /** Subscribe to changes for a specific entity type. Returns an unsubscribe function. */
  on(entityType: string, listener: Listener): () => void {
    if (!this.listeners.has(entityType)) {
      this.listeners.set(entityType, new Set());
    }
    this.listeners.get(entityType)!.add(listener);
    return () => {
      this.listeners.get(entityType)?.delete(listener);
    };
  }

  /** Subscribe to ALL entity change events. Returns an unsubscribe function. */
  onAny(listener: Listener): () => void {
    this.anyListeners.add(listener);
    return () => {
      this.anyListeners.delete(listener);
    };
  }

  /**
   * Register invalidation rules against a QueryClient.
   * When a matching event fires, the specified query keys are invalidated.
   * Returns an unsubscribe function to remove all registered listeners.
   */
  registerRules(queryClient: QueryClient, rules: InvalidationRule[]): () => void {
    const unsubscribers: (() => void)[] = [];

    for (const rule of rules) {
      const listener: Listener = (event) => {
        // Check action filter
        if (rule.trigger.actions && !rule.trigger.actions.includes(event.action)) {
          return;
        }
        // Invalidate all specified query keys
        for (const queryKey of rule.invalidate) {
          queryClient.invalidateQueries({ queryKey });
        }
      };

      unsubscribers.push(this.on(rule.trigger.entityType, listener));
    }

    return () => {
      unsubscribers.forEach((unsub) => unsub());
    };
  }
}

// ─── Singleton Instance ───────────────────────────────────────────

/** Global entity change bus singleton. */
export const entityChangeBus = new EntityChangeBus();

/** Convenience function to emit a data change event. */
export function emitEntityChange(event: EntityChangeEvent): void {
  entityChangeBus.emit(event);
}
