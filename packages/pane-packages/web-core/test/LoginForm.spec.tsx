import React from 'react';
import { render, screen } from '@testing-library/react';
import axios from 'axios';
import { describe, expect, it, vi } from 'vitest';

import { SiteConfigProvider, type SiteConfig } from '../src/context/SiteConfigContext';

vi.stubGlobal('React', React);

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});

const apiClient = axios.create();

const siteConfig: SiteConfig = {
  apiClient,
  loginPath: '/login',
  siteName: 'MDM',
  logoSrc: '/images/logo.svg',
  logoFullSrc: '/images/logo_full.svg',
  menuGroups: [],
  tabRegistry: {},
  pathToTab: () => null,
  tabToPath: () => '/',
};

async function renderLoginForm() {
  const { default: LoginForm } = await import('../src/components/auth/LoginForm');

  render(
    <SiteConfigProvider config={siteConfig}>
      <LoginForm />
    </SiteConfigProvider>,
  );
}

describe('LoginForm 返回首页链接', () => {
  it('应直接指向公开首页，避免根路由根据旧登录态进入工作台', async () => {
    await renderLoginForm();

    expect(screen.getByRole('link', { name: '返回首页' }).getAttribute('href')).toBe(
      '/website/index.html',
    );
  });
});
