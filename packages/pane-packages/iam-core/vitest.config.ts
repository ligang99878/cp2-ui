/**
 * Vitest 配置 — @pane/iam-core 包单元测试
 *
 * 设计要点：
 * 1. 使用 vite-tsconfig-paths 自动解析 tsconfig.json 中的路径别名；
 * 2. 手动 alias 对齐 peerDependency 包的实际源码路径；
 * 3. reflect-metadata 在 setup 中统一加载（NestJS 装饰器依赖）；
 * 4. 测试文件限定在 test/ 目录下。
 */
import { defineConfig } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';
import { resolve } from 'node:path';

export default defineConfig({
  plugins: [
    tsconfigPaths({
      projects: [resolve(__dirname, 'tsconfig.json')],
    }),
  ],
  test: {
    globals: true,
    environment: 'node',
    setupFiles: [resolve(__dirname, 'test/setup.ts')],
    include: ['test/**/*.spec.ts'],
    exclude: ['node_modules/**', 'dist/**'],
    testTimeout: 10_000,
    alias: {
      '@pane/server-core': resolve(
        __dirname,
        '../server-core/src',
      ),
      '@pane/shared': resolve(
        __dirname,
        '../shared/src',
      ),
      '@pane-mdg/shared': resolve(
        __dirname,
        '../../../packages/shared/src',
      ),
      '@pane/permission-engine': resolve(
        __dirname,
        '../permission-engine/src',
      ),
    },
  },
});
