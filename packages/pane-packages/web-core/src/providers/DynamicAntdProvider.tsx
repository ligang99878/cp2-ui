import React from 'react';
import { ConfigProvider, App } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import { useTheme } from '../context/ThemeContext';

/**
 * Ant Design ConfigProvider that consumes the dynamic theme from ThemeContext.
 * Falls back to static default theme if ThemeContext is not available.
 */
export default function DynamicAntdProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { antdTheme } = useTheme();

  return (
    <ConfigProvider theme={antdTheme} locale={zhCN}>
        <App>{children}</App>
      </ConfigProvider>
    );
}
