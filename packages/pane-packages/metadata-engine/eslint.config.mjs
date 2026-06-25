// @pane/metadata-engine ESLint 配置（参考 @pane/lifecycle-engine 风格）
// TS strict 配套硬保：no-explicit-any + ban-ts-comment = error
import tseslint from 'typescript-eslint';

// ─── Custom Rules ───────────────────────────────────────────────────────────
import noEavHardcodedTargetType from './eslint-rules/no-eav-hardcoded-target-type.mjs';
import requireSchemaCacheInvalidation from './eslint-rules/require-schema-cache-invalidation.mjs';

const mdmPlugin = {
  rules: {
    'no-eav-hardcoded-target-type': noEavHardcodedTargetType,
    'require-schema-cache-invalidation': requireSchemaCacheInvalidation,
  },
};

export default tseslint.config(
  {
    ignores: ['dist/**', 'node_modules/**', '.turbo/**', '*.tsbuildinfo', 'eslint-rules/**'],
  },
  ...tseslint.configs.recommended,
  // FATAL compliance: ban ALL inline eslint directives
  {
    linterOptions: {
      noInlineConfig: true,
      reportUnusedDisableDirectives: 'error',
    },
  },
  {
    files: ['src/**/*.ts'],
    languageOptions: {
      parserOptions: {
        ecmaVersion: 2022,
        sourceType: 'module',
        // 让 ESLint parser 感知 TypeScript 的 emitDecoratorMetadata（装饰器元数据发射）
        // 与 experimentalDecorators（实验性装饰器）开关，从而让
        // @typescript-eslint/consistent-type-imports（一致性类型导入）规则
        // 在含装饰器的文件中，正确把构造函数注入参数视为运行时使用，避免误报。
        // 参考：https://typescript-eslint.io/rules/consistent-type-imports/#caveat-decorators-experimentaldecorators-true--emitdecoratormetadata-true
        emitDecoratorMetadata: true,
        experimentalDecorators: true,
      },
    },
    plugins: {
      '@mdm': mdmPlugin,
    },
    rules: {
      // EAV 架构保护（L2 硬保）
      '@mdm/no-eav-hardcoded-target-type': ['error', {
        allowedFilePatterns: [
          'characteristic-resolution.service.ts',
          'characteristics.service.ts',
          'char-bindings.service.ts',
          'platform-entity-fields.controller.ts',
        ],
      }],
      '@mdm/require-schema-cache-invalidation': 'error',
      'no-warning-comments': [
        'error',
        {
          terms: ['eslint-disable'],
          location: 'anywhere',
        },
      ],
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/ban-ts-comment': ['error', {
        'ts-ignore': true,
        'ts-nocheck': true,
        'ts-expect-error': 'allow-with-description',
      }],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/consistent-type-imports': ['error', {
        prefer: 'type-imports',
        fixStyle: 'inline-type-imports',
      }],
      'no-console': ['warn', { allow: ['warn', 'error'] }],
    },
  },
);
