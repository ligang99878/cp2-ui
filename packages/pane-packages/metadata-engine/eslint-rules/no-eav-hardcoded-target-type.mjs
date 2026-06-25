/**
 * ESLint 自定义规则：no-eav-hardcoded-target-type
 *
 * 禁止在业务代码中硬编码 EAV targetType / entityTypeCode 字符串。
 * 所有 EAV 目标类型编码必须从 @pane/shared 单一来源引入。
 *
 * 豁免：
 * - 规则本身定义的 allowedFilePatterns 匹配的文件（如 eav.ts 单一来源文件、
 *   底层引擎层需要与 Prisma 枚举值对齐的 HIERARCHY_CONFIG 等）
 * - import / export 声明
 * - 类型注解位置（如 as const satisfies 的 Record 值）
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
        'EAV targetType / entityTypeCode 必须从 @pane/shared 单一来源引入，禁止在业务代码中硬编码。',
    },
    fixable: null,
    hasSuggestions: false,
    schema: [
      {
        type: 'object',
        properties: {
          allowedFilePatterns: {
            type: 'array',
            items: { type: 'string' },
            default: [],
          },
        },
        additionalProperties: false,
      },
    ],
    deprecated: false,
    messages: {
      hardcodedTargetType:
        '禁止硬编码 EAV targetType "{{value}}"。请从 @pane/shared 引入 EAV_TARGET_TYPES / EAV_ENTITY_TYPE_CODE_MAP / EAV_OBJECT_TYPE_ITEMS 等常量。',
    },
  },
  create(context) {
    const options = context.options[0] || {};
    const allowedFilePatterns = options.allowedFilePatterns || [];

    const filename = (context.filename || context.getFilename()).replace(/\\/g, '/');

    // 检查当前文件是否在豁免列表中
    if (allowedFilePatterns.some((pattern) => filename.includes(pattern))) {
      return {};
    }

    /**
     * EAV 目标类型字符串集合（Prisma targetType 枚举值）
     * 仅拦截 UPPER_CASE 形式（即 Prisma enum 值），不拦截 PascalCase 的 entityTypeCode，
     * 因为后者由 TypeScript 类型系统保护。
     */
    const EAV_TARGET_TYPE_STRINGS = new Set([
      'ITEM_CATEGORY',
      'OPERATION_TYPE',
      'WORK_CENTER_TYPE',
      'EQUIPMENT_TYPE',
      'SALES_ORDER',
      'SALES_ORDER_ITEM',
      'OPERATION',
    ]);

    /**
     * 合并两套字符串（当前仅用 targetType）
     */
    const ALL_EAV_STRINGS = EAV_TARGET_TYPE_STRINGS;

    /**
     * 检查节点是否为 import 源字符串（仅检查 import 'xxx' 中的字符串值）
     */
    function isImportSourceLiteral(node) {
      return (
        node.parent &&
        node.parent.type === 'ImportDeclaration' &&
        node.parent.source === node
      );
    }

    return {
      Literal(node) {
        if (typeof node.value !== 'string') return;
        if (!ALL_EAV_STRINGS.has(node.value)) return;

        // 跳过 import 源字符串（如 import { Foo } from 'ITEM_CATEGORY'）
        if (isImportSourceLiteral(node)) return;

        context.report({
          node,
          messageId: 'hardcodedTargetType',
          data: { value: node.value },
        });
      },

      TemplateLiteral(node) {
        // 检查模板字符串中的静态部分
        for (const quasi of node.quasis) {
          if (ALL_EAV_STRINGS.has(quasi.value.raw)) {
            context.report({
              node: quasi,
              messageId: 'hardcodedTargetType',
              data: { value: quasi.value.raw },
            });
          }
        }
      },
    };
  },
};

export default rule;
