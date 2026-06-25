import React from 'react';
import { ConfigProvider, App } from 'antd';
import type { ThemeConfig } from 'antd';
import defaultTheme from '../styles/theme';

export default function AntdProvider({
  children,
  theme,
}: {
  children: React.ReactNode;
  theme?: ThemeConfig;
}) {
  return (
    <ConfigProvider theme={theme ?? defaultTheme}>
        <App>{children}</App>
      </ConfigProvider>
    );
}
