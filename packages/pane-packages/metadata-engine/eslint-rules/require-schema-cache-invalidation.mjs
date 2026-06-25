/**
 * ESLint 自定义规则：require-schema-cache-invalidation
 *
 * 要求 char-bindings.service.ts 中的 create / update / remove / batchMulti 方法
 * 必须包含 clearSchemaCache 调用，确保绑定变更后 schema 缓存及时失效。
 *
 * @type {import('eslint').Rule.RuleModule}
 */
const rule = {
  meta: {
    type: 'problem',
    severity: 'S1',
    dimension: 'architecture',
    docs: {
      description:
        'CharBindingsService 的 create/update/remove/batchMulti 方法必须调用 clearSchemaCache 使 schema 缓存失效。',
    },
    fixable: null,
    hasSuggestions: false,
    schema: [],
    deprecated: false,
    messages: {
      missingCacheClear:
        '方法 "{{methodName}}" 变更了特征绑定关系，必须调用 this.resolutionService.clearSchemaCache() 使对应实体的 schema 缓存失效。',
    },
  },
  create(context) {
    const filename = (context.filename || context.getFilename()).replace(/\\/g, '/');

    // 仅对 char-bindings.service.ts 生效
    if (!filename.endsWith('char-bindings.service.ts')) {
      return {};
    }

    /** 需要检查的方法名 */
    const REQUIRED_METHODS = new Set(['create', 'update', 'remove', 'batchMulti']);

    /**
     * 递归检查 AST 节点（及其子节点）是否包含对 clearSchemaCache 的调用
     */
    function containsClearSchemaCacheCall(node) {
      if (!node || typeof node !== 'object') return false;

      // CallExpression: this.resolutionService.clearSchemaCache(...)
      if (node.type === 'CallExpression') {
        const callee = node.callee;
        // 直接属性访问：x.clearSchemaCache
        if (
          callee.type === 'MemberExpression' &&
          callee.property.type === 'Identifier' &&
          callee.property.name === 'clearSchemaCache'
        ) {
          return true;
        }
      }

      // 递归遍历子节点
      for (const key of Object.keys(node)) {
        if (key === 'parent') continue; // 防止循环
        const child = node[key];
        if (Array.isArray(child)) {
          for (const item of child) {
            if (item && typeof item === 'object' && containsClearSchemaCacheCall(item)) {
              return true;
            }
          }
        } else if (child && typeof child === 'object') {
          if (containsClearSchemaCacheCall(child)) return true;
        }
      }

      return false;
    }

    return {
      MethodDefinition(node) {
        if (!node.key || node.key.type !== 'Identifier') return;
        const methodName = node.key.name;

        if (!REQUIRED_METHODS.has(methodName)) return;

        // 仅检查 async 方法（所有绑定操作都是 async）
        if (!node.value || node.value.type !== 'FunctionExpression') return;

        const methodBody = node.value.body;
        if (!methodBody) return;

        if (!containsClearSchemaCacheCall(methodBody)) {
          context.report({
            node: node.key,
            messageId: 'missingCacheClear',
            data: { methodName },
          });
        }
      },
    };
  },
};

export default rule;
