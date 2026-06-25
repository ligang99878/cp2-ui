import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

export default defineConfig({
  plugins: [react()],
  define: {
    'process.env.NODE_ENV': JSON.stringify('development'),
    'process.env.NEXT_PUBLIC_SKIP_AUTH': JSON.stringify('true'),
    'process.env.NEXT_PUBLIC_DEV_TOKEN': JSON.stringify('dev-token'),
    'process.env.NEXT_PUBLIC_BASE_DOMAIN': JSON.stringify('localhost'),
    'process.env.NEXT_PUBLIC_API_URL': JSON.stringify('http://localhost:3005'),
    'process.env.NEXT_PUBLIC_APP_VERSION': JSON.stringify('0.1.0-dev'),
    'process.env': '{}',
  },
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
      '@pane-mdg/shared': resolve(__dirname, 'packages/shared/src'),
      '@pane-wms/shared': resolve(__dirname, 'packages/wms-shared/src'),
      '@pane-pane-order/shared': resolve(__dirname, 'packages/oms-shared/src'),
      '@pane-prod/shared': resolve(__dirname, 'packages/pms-shared/src'),
      '@pane/web-core': resolve(__dirname, 'packages/pane-packages/web-core/src'),
      '@pane/shared': resolve(__dirname, 'packages/pane-packages/shared/src'),
      '@pane/form-blocks': resolve(__dirname, 'packages/pane-packages/form-blocks/src'),
    },
  },
  server: {
    port: 3020,
    open: true,
  },
  css: {
    modules: {
      localsConvention: 'camelCaseOnly',
    },
  },
  optimizeDeps: {
    include: [
      'react', 'react-dom', 'react-router-dom',
      'antd', '@ant-design/icons', '@ant-design/pro-components',
      'zustand', '@tanstack/react-query', 'axios', 'dayjs',
    ],
  },
});
