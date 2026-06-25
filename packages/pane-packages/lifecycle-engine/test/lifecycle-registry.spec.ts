/**
 * LifecycleRegistry 单元测试
 *
 * 覆盖：
 *   - register() + get()：注册和查找生命周期定义
 *   - getAll()：返回所有已注册定义
 *   - has()：判断实体类型是否已注册
 *   - 重复注册覆盖、未注册类型返回 undefined
 */
import { describe, it, expect } from 'vitest';
import { LifecycleRegistry } from '../src/lifecycle-registry';
import type { LifecycleDefinition } from '@pane-mdg/shared';

// ─── 测试用 LifecycleDefinition 工厂 ─────────────────────────────

function makeDefinition(entityType: string): LifecycleDefinition {
  return {
    entityType,
    statusField: 'status',
    states: {
      DRAFT: { label: '草稿' },
      ACTIVE: { label: '生效' },
    },
    transitions: [],
  };
}

// ─── 测试 ────────────────────────────────────────────────────────

describe('LifecycleRegistry — 生命周期注册表', () => {
  it('register + get：注册后可通过 entityType 查找定义', () => {
    const registry = new LifecycleRegistry();
    const def = makeDefinition('ITEM');

    registry.register(def);

    expect(registry.get('ITEM')).toBe(def);
  });

  it('get：未注册的 entityType 返回 undefined', () => {
    const registry = new LifecycleRegistry();

    expect(registry.get('UNKNOWN')).toBeUndefined();
  });

  it('register：重复注册同一 entityType 会覆盖', () => {
    const registry = new LifecycleRegistry();
    const defV1 = makeDefinition('ITEM');
    const defV2: LifecycleDefinition = {
      entityType: 'ITEM',
      statusField: 'publishStatus',
      states: { DRAFT: { label: '草稿' } },
      transitions: [],
    };

    registry.register(defV1);
    registry.register(defV2);

    expect(registry.get('ITEM')).toBe(defV2);
  });

  it('getAll：返回所有已注册定义', () => {
    const registry = new LifecycleRegistry();
    const itemDef = makeDefinition('ITEM');
    const bomDef = makeDefinition('BOM');

    registry.register(itemDef);
    registry.register(bomDef);

    const all = registry.getAll();
    expect(all).toHaveLength(2);
    expect(all).toContainEqual(itemDef);
    expect(all).toContainEqual(bomDef);
  });

  it('getAll：返回的是拷贝，不影响内部 Map', () => {
    const registry = new LifecycleRegistry();
    registry.register(makeDefinition('ITEM'));

    const all = registry.getAll();
    // 修改返回的数组不应影响内部状态
    all.pop();
    expect(registry.getAll()).toHaveLength(1);
  });

  it('has：已注册返回 true，未注册返回 false', () => {
    const registry = new LifecycleRegistry();
    registry.register(makeDefinition('ITEM'));

    expect(registry.has('ITEM')).toBe(true);
    expect(registry.has('BOM')).toBe(false);
  });
});
