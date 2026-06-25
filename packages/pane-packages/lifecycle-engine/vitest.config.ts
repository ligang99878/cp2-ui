/**
 * Vitest 配置 — lifecycle-engine 包单元测试
 *
 * 设计要点：
 * 1. 使用 Vite 原生 tsconfig paths 解析（resolve.tsconfigPaths）；
 * 2. 对 workspace 依赖（@pane-mdg/shared、@pane/server-core）设置别名，
 *    指向源码目录而非构建产物，避免测试前需先 build 依赖包；
 * 3. reflect-metadata 在 setup 中加载，保证 NestJS 装饰器元数据可用。
 */
import { defineConfig } from 'vitest/config';
import { resolve } from 'node:path';

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    alias: {
      '@pane-mdg/shared': resolve(__dirname, '../../shared/src'),
      '@pane/server-core': resolve(__dirname, '../server-core/src'),
    },
  },
  test: {
    globals: true,
    environment: 'node',
    include: ['test/**/*.spec.ts'],
    exclude: ['node_modules/**', 'dist/**'],
    setupFiles: [resolve(__dirname, 'test/setup.ts')],
    testTimeout: 10_000,
  },
});
