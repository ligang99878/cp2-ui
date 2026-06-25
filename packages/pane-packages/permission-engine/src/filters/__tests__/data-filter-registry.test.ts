import { DataFilterRegistry } from '../data-filter-registry';
import { BaseDataFilter, type DataFilterContext } from '../base-data-filter';

// ── 测试用 filter 实现 ──────────────────────────────────────────

class TestFilterA extends BaseDataFilter {
  readonly code = 'filter_a';
  readonly name = '测试过滤器 A';

  buildWhereClause(_ctx: DataFilterContext): Record<string, unknown> {
    return { fieldA: 'value_a' };
  }
}

class TestFilterB extends BaseDataFilter {
  readonly code = 'filter_b';
  readonly name = '测试过滤器 B';

  buildWhereClause(_ctx: DataFilterContext): Record<string, unknown> {
    return { fieldB: 'value_b' };
  }
}

class DuplicateCodeFilter extends BaseDataFilter {
  readonly code = 'filter_a'; // 与 TestFilterA 重复
  readonly name = '重复编码过滤器';

  buildWhereClause(_ctx: DataFilterContext): Record<string, unknown> {
    return {};
  }
}

// ── Test suite ──────────────────────────────────────────────────

describe('DataFilterRegistry', () => {
  let registry: DataFilterRegistry;

  beforeEach(() => {
    registry = new DataFilterRegistry();
  });

  describe('注册自定义过滤器', () => {
    it('应该成功注册过滤器并可通过 code 查找', () => {
      const filter = new TestFilterA();
      registry.register(filter);

      const found = registry.get('filter_a');

      expect(found).toBe(filter);
    });

    it('注册重复 code 时应该抛出错误', () => {
      registry.register(new TestFilterA());

      expect(() => registry.register(new DuplicateCodeFilter())).toThrow(
        'DataFilterRegistry: duplicate filter code "filter_a"',
      );
    });

    it('应该支持注册多个不同 code 的过滤器', () => {
      registry.register(new TestFilterA());
      registry.register(new TestFilterB());

      expect(registry.get('filter_a')).toBeInstanceOf(TestFilterA);
      expect(registry.get('filter_b')).toBeInstanceOf(TestFilterB);
    });
  });

  describe('查找过滤器', () => {
    it('已注册的 code 应该返回对应过滤器', () => {
      const filter = new TestFilterA();
      registry.register(filter);

      expect(registry.get('filter_a')).toBe(filter);
    });

    it('未注册的 code 应该返回 undefined', () => {
      expect(registry.get('non_existent')).toBeUndefined();
    });
  });

  describe('has 方法', () => {
    it('已注册的 code 应该返回 true', () => {
      registry.register(new TestFilterA());

      expect(registry.has('filter_a')).toBe(true);
    });

    it('未注册的 code 应该返回 false', () => {
      expect(registry.has('non_existent')).toBe(false);
    });
  });

  describe('getAll 方法', () => {
    it('无注册时应该返回空数组', () => {
      expect(registry.getAll()).toEqual([]);
    });

    it('应该返回所有已注册的过滤器', () => {
      const filterA = new TestFilterA();
      const filterB = new TestFilterB();
      registry.register(filterA);
      registry.register(filterB);

      const all = registry.getAll();

      expect(all).toHaveLength(2);
      expect(all).toContain(filterA);
      expect(all).toContain(filterB);
    });
  });
});
