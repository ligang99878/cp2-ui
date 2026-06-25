/**
 * Vitest 配置（Vitest configuration）—— @pane/server-core 包单元测试
 *
 * 设计要点：
 * 1. 路径别名与 tsconfig.json 保持一致；
 * 2. Node 环境运行（服务端包）；
 * 3. 加载 reflect-metadata 以支持 NestJS 装饰器；
 * 4. 仅匹配 test/ 目录下的测试文件。
 */
import { defineConfig } from 'vitest/config';
import { resolve } from 'node:path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['test/**/*.spec.ts'],
    exclude: ['node_modules/**', 'dist/**'],
    testTimeout: 10_000,
  },
  resolve: {
    alias: {
      // 让 import '@pane/shared' 等跨包引用在测试时能正确解析
      // 此包为 private 且 main 指向 src/index.ts，Vitest 直接使用源码即可
    },
  },
});
