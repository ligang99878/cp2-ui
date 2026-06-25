'use client';

import React from 'react';
import { SiteConfigProvider, type SiteConfig } from '../context/SiteConfigContext';
import { ThemeProvider } from '../context/ThemeContext';
import DynamicAntdProvider from './DynamicAntdProvider';
import QueryProvider from './QueryProvider';

/**
 * Combined provider that wraps SiteConfig + Theme + Antd + QueryClient.
 * Theme is loaded from backend API; defaults are used as fallback.
 */
export default function SiteProvider({
  config,
  children,
}: {
  config: SiteConfig;
  children: React.ReactNode;
}) {
  return (
    <SiteConfigProvider config={config}>
      <ThemeProvider>
        <DynamicAntdProvider>
          <QueryProvider>{children}</QueryProvider>
        </DynamicAntdProvider>
      </ThemeProvider>
    </SiteConfigProvider>
  );
}
