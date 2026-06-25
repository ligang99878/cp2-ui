/**
 * route-helpers 单元测试
 *
 * 验证路由辅助函数：
 * - buildRouteFns：从 pages 注册表生成 pathToTab / tabToPath
 *   - 简单路由匹配
 *   - 带参数路由匹配（hasIdParam）
 *   - 根路径 '/' 重定向
 *   - 不匹配路径返回 null
 * - menuItem：从 pages 注册表生成菜单项
 * - confirmDeleteWithAck：函数签名和基本行为验证
 */
import { describe, it, expect, vi } from 'vitest';
import {
  buildRouteFns,
  menuItem,
  type PageRouteInfo,
} from '../../src/lib/route-helpers';
import type { TabDefinition } from '../../src/context/SiteConfigContext';

// ── 测试数据 ─────────────────────────────────────────────────

const pages: Record<string, PageRouteInfo> = {
  Dashboard: { path: '/dashboard', label: '仪表盘', fullbleed: true },
  Materials: { path: '/materials', label: '物料主数据' },
  MaterialDetail: { path: '/materials/:id', label: '物料详情', hasIdParam: true },
  BomDetail: { path: '/bom/:id', label: 'BOM 详情', hasIdParam: true },
  ProcessDetail: { path: '/process/:packId', label: '工序详情', hasIdParam: true },
};

// ── buildRouteFns 测试 ───────────────────────────────────────

describe('buildRouteFns', () => {
  const { pathToTab, tabToPath } = buildRouteFns(pages);

  describe('pathToTab', () => {
    it('简单路径应匹配对应 TabDefinition', () => {
      const result = pathToTab('/materials');
      expect(result).toEqual({
        key: 'materials',
        label: '物料主数据',
        componentKey: 'Materials',
      });
    });

    it('带参数路径应匹配并提取 id', () => {
      const result = pathToTab('/materials/abc-123');
      expect(result).toEqual({
        key: 'materials:detail:abc-123',
        label: '物料详情',
        componentKey: 'MaterialDetail',
        params: { id: 'abc-123' },
      });
    });

    it('根路径 "/" 应重定向到默认 rootPath', () => {
      const result = pathToTab('/');
      expect(result).toEqual({
        key: 'dashboard',
        label: '仪表盘',
        componentKey: 'Dashboard',
      });
    });

    it('不匹配路径应返回 null', () => {
      const result = pathToTab('/nonexistent');
      expect(result).toBeNull();
    });

    it('支持自定义 rootPath', () => {
      const customPages: Record<string, PageRouteInfo> = {
        Home: { path: '/home', label: '首页' },
      };
      const { pathToTab } = buildRouteFns(customPages, { rootPath: '/home' });

      const result = pathToTab('/');
      expect(result).not.toBeNull();
      expect((result as TabDefinition).componentKey).toBe('Home');
    });

    it('不同参数名（如 :packId）也应正确匹配', () => {
      const result = pathToTab('/process/pack-001');
      expect(result).not.toBeNull();
      expect((result as TabDefinition).params?.id).toBe('pack-001');
      expect((result as TabDefinition).key).toBe('process:detail:pack-001');
    });
  });

  describe('tabToPath', () => {
    it('简单 tab key 应转换为路径', () => {
      expect(tabToPath('materials')).toBe('/materials');
    });

    it('详情 tab key 应转换为带 id 的路径', () => {
      expect(tabToPath('materials:detail:abc-123')).toBe('/materials/abc-123');
    });

    it('BOM 详情 tab key 应正确转换', () => {
      expect(tabToPath('bom:detail:bom-456')).toBe('/bom/bom-456');
    });
  });
});

// ── menuItem 测试 ─────────────────────────────────────────────

describe('menuItem', () => {
  it('应从 pages 注册表生成正确的 MenuItem 结构', () => {
    const item = menuItem(pages, 'Materials');
    expect(item).toEqual({
      key: 'materials',
      label: '物料主数据',
      tab: { key: 'materials', label: '物料主数据', componentKey: 'Materials' },
    });
  });

  it('带 menuCode 时应包含 menuCode 字段', () => {
    const item = menuItem(pages, 'Materials', 'users');
    expect(item.menuCode).toBe('users');
  });

  it('不传 menuCode 时不应包含 menuCode 字段', () => {
    const item = menuItem(pages, 'Materials');
    expect('menuCode' in item).toBe(false);
  });

  it('hasIdParam 的页面应去掉 /:id 后缀作为 key', () => {
    const item = menuItem(pages, 'MaterialDetail');
    // path = '/materials/:id' → replace /:id → '/materials' → slice(1) → 'materials'
    expect(item.key).toBe('materials');
  });

  it('不存在的 componentKey 应抛出错误', () => {
    expect(() => menuItem(pages, 'NonExistent')).toThrow(
      '[menuItem] Page "NonExistent" not found in pages registry',
    );
  });
});
