import React from 'react';

import { render, screen } from '@testing-library/react';
import type { MenuProps } from 'antd';
import { describe, expect, it, beforeAll } from 'vitest';

import { PageTabs } from '../../src/components/common/PageTabs';
import { PaneSplitCard } from '../../src/components/common/PaneSplitCard';
import { StandardDashboardHeader } from '../../src/components/layouts/StandardDashboardHeader';

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeAll(() => {
  Object.defineProperty(globalThis, 'ResizeObserver', {
    value: ResizeObserverStub,
    writable: true,
  });
  Object.defineProperty(window, 'matchMedia', {
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
    writable: true,
  });
});

describe('standard layout components', () => {
  it('renders the standard dashboard header with collapsed logo state', () => {
    const menuItems: MenuProps['items'] = [];

    const { container } = render(
      <StandardDashboardHeader
        collapsed
        fullLogoSrc="/images/logo-zqianli-brand.png"
        collapsedLogoSrc="/images/logo-zqianli-icon.png"
        tenantName="示例租户"
        menuItems={menuItems}
      />,
    );

    expect(container.querySelector('.dashboard-header')).not.toBeNull();
    expect(container.querySelector('.dashboard-header__logo--collapsed')).not.toBeNull();
    expect(screen.getByAltText('ZQIANLI').getAttribute('src')).toBe('/images/logo-zqianli-icon.png');
    expect(screen.getByText('示例租户')).not.toBeNull();
  });

  it('applies the standard page tabs class while preserving caller className', () => {
    const { container } = render(
      <PageTabs
        className="custom-tabs"
        items={[
          { key: 'base', label: '基础信息', children: <div>基础内容</div> },
        ]}
      />,
    );

    const tabs = container.querySelector('.standard-page-tabs');
    expect(tabs).not.toBeNull();
    expect(tabs?.classList.contains('custom-tabs')).toBe(true);
    expect(screen.getByRole('tab', { name: '基础信息' })).not.toBeNull();
  });

  it('renders a single pane card split into navigation and content regions', () => {
    const { container } = render(
      <PaneSplitCard
        nav={<div>分类导航</div>}
        content={<div>内容区域</div>}
      />,
    );

    expect(container.querySelectorAll('.pane-split-card')).toHaveLength(1);
    expect(container.querySelectorAll('.ant-card')).toHaveLength(1);
    expect(container.querySelector('.pane-split-card__nav')).not.toBeNull();
    expect(container.querySelector('.pane-split-card__content')).not.toBeNull();
    expect(screen.getByText('分类导航')).not.toBeNull();
    expect(screen.getByText('内容区域')).not.toBeNull();
  });
});
