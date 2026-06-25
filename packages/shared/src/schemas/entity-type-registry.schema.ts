import { z } from 'zod';

// ── 共享枚举值 ───────────────────────────────────────────────

export const fieldRoleEnum = z.enum(['FIXED', 'VARIANT', 'DERIVED']);
export const attributeSourceEnum = z.enum(['SCHEMA_COLUMN', 'CHARACTERISTIC', 'FORM_FIELD']);
export const characteristicBindingModeEnum = z.enum(['ITEM_BRIDGE', 'OPERATION_BRIDGE', 'ENTITY_POLYMORPHIC', 'CATEGORY_OWNER', 'NONE']);
export const entityTierEnum = z.enum(['CORE', 'SUPPORTING', 'EXECUTION_LOG']);
export const entityKindEnum = z.enum(['BUSINESS_ENTITY', 'BASE_DEFINITION', 'RULE_LOGIC']);

// ── 实体类型域 Schemas ──────────────────────────────────────

export const aggregateConfigSchema = z.object({
  rootEntityCode: z.string(),
  compileHints: z.object({
    loadStrategy: z.enum(['EAGER', 'LAZY']),
    maxDepth: z.number().int().min(1).max(10),
    cascadePublish: z.boolean(),
  }),
  accessPattern: z.enum(['FULL_AGGREGATE', 'ROOT_ONLY']),
  version: z.number().int().min(1),
});

export type AggregateConfig = z.infer<typeof aggregateConfigSchema>;

export const entityTypeDomainSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  sortOrder: z.number(),
  color: z.string().nullable(),
  bgColor: z.string().nullable(),
  aggregateConfig: aggregateConfigSchema.nullable().optional(),
  isActive: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type EntityTypeDomain = z.infer<typeof entityTypeDomainSchema>;

// ── 实体类型注册表 Schemas ──────────────────────────────────────

export const entityTypeRegistrySchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  completeness: z.enum(['HIGH', 'MEDIUM', 'LOW']),
  tableName: z.string().nullable(),
  domainId: z.string(),
  sortOrder: z.number(),
  fieldSchema: z.unknown().nullable(),
  jsonSchema: z.unknown().nullable().optional(),
  parentEntityCode: z.string().nullable().optional(),
  isActive: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
  // ── Plan B 新增配置列 ──
  characteristicBindingMode: characteristicBindingModeEnum,
  prismaModelName: z.string().nullable(),
  entityTypeEnumValue: z.string().nullable(),
  codeField: z.string(),
  nameField: z.string(),
  tier: entityTierEnum,
  entityKind: entityKindEnum,
  characteristicOwnerField: z.string().nullable(),
});

export type EntityTypeRegistry = z.infer<typeof entityTypeRegistrySchema>;

export const createEntityTypeRegistrySchema = z.object({
  code: z.string().min(1).max(80).optional(),
  name: z.string().min(1).max(120),
  description: z.string().max(500).nullish(),
  completeness: z.enum(['HIGH', 'MEDIUM', 'LOW']).default('LOW'),
  tableName: z.string().max(100).nullish(),
  domainId: z.string().max(26).optional(),
  fieldSchema: z.unknown().nullish(),
  parentEntityCode: z.string().max(80).nullish(),
  sortOrder: z.number().int().default(0),
  isActive: z.boolean().default(true),
  // ── Plan B 新增 ──
  characteristicBindingMode: characteristicBindingModeEnum.default('NONE'),
  prismaModelName: z.string().max(60).nullish(),
  entityTypeEnumValue: z.string().max(40).nullish(),
  codeField: z.string().max(60).default('code'),
  nameField: z.string().max(60).default('name'),
  tier: entityTierEnum.default('CORE'),
  entityKind: entityKindEnum.default('BUSINESS_ENTITY'),
  characteristicOwnerField: z.string().max(60).nullish(),
});

export type CreateEntityTypeRegistry = z.infer<typeof createEntityTypeRegistrySchema>;

export const updateEntityTypeRegistrySchema = createEntityTypeRegistrySchema.partial();

export type UpdateEntityTypeRegistry = z.infer<typeof updateEntityTypeRegistrySchema>;

// ── 实体类型属性定义（EntityTypeAttribute）─────────────────────

export const entityTypeAttributeSchema = z.object({
  id: z.string(),
  entityTypeId: z.string(),
  fieldKey: z.string(),
  displayName: z.string(),
  dataType: z.string(),
  fieldRole: fieldRoleEnum,
  attributeSource: attributeSourceEnum,
  sourceCharacteristicId: z.string().nullable(),
  sourceColumnName: z.string().nullable(),
  required: z.boolean(),
  sortOrder: z.number(),
  groupName: z.string().nullable(),
  constraints: z.unknown().nullable(),
  description: z.string().nullable(),
  isActive: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
  sourceCharacteristic: z.object({
    id: z.string(),
    code: z.string(),
    name: z.string(),
  }).nullable().optional(),
});

export type EntityTypeAttribute = z.infer<typeof entityTypeAttributeSchema>;

export const createEntityTypeAttributeSchema = z.object({
  fieldKey: z.string().min(1).max(60),
  displayName: z.string().min(1).max(120),
  dataType: z.string().min(1).max(30),
  fieldRole: fieldRoleEnum.default('FIXED'),
  attributeSource: attributeSourceEnum,
  sourceCharacteristicId: z.string().max(26).nullish(),
  sourceColumnName: z.string().max(60).nullish(),
  required: z.boolean().default(false),
  sortOrder: z.number().int().default(0),
  groupName: z.string().max(60).nullish(),
  constraints: z.unknown().nullish(),
  description: z.string().max(500).nullish(),
});

export type CreateEntityTypeAttribute = z.infer<typeof createEntityTypeAttributeSchema>;

export const updateEntityTypeAttributeSchema = z.object({
  displayName: z.string().min(1).max(120),
  dataType: z.string().min(1).max(30),
  fieldRole: fieldRoleEnum,
  required: z.boolean(),
  sortOrder: z.number().int(),
  groupName: z.string().max(60).nullable(),
  constraints: z.unknown().nullable(),
  description: z.string().max(500).nullable(),
  isActive: z.boolean(),
}).partial();

export type UpdateEntityTypeAttribute = z.infer<typeof updateEntityTypeAttributeSchema>;

// ── 实体类型画像（Profile）聚合返回 ─────────────────────────────

export const entityTypeProfileSchema = z.object({
  registry: entityTypeRegistrySchema,
  attributes: z.object({
    count: z.number(),
    items: z.array(entityTypeAttributeSchema),
  }),
  characteristics: z.object({
    count: z.number(),
    items: z.array(z.object({
      id: z.string(),
      code: z.string(),
      name: z.string(),
      valueType: z.string(),
    })),
  }),
  formDefinitions: z.object({
    count: z.number(),
    items: z.array(z.object({
      id: z.number(),
      code: z.string(),
      name: z.string(),
      status: z.string(),
    })),
  }),
  embeddedRules: z.object({
    count: z.number(),
    summary: z.array(z.object({
      ruleType: z.string(),
      count: z.number(),
    })),
  }),
  fkReferences: z.object({
    referencedBy: z.array(z.object({
      sourceTable: z.string(),
      sourceField: z.string(),
      relationType: z.string(),
      layer: z.string().optional(),
    })),
    referencesTo: z.array(z.object({
      targetTable: z.string(),
      sourceField: z.string(),
      relationType: z.string(),
      layer: z.string().optional(),
    })),
  }),
});

export type EntityTypeProfile = z.infer<typeof entityTypeProfileSchema>;

// ── 增强版 TableInfo（合并注册数据）───────────────────────────

export const enhancedTableInfoSchema = z.object({
  tableName: z.string(),
  tableComment: z.string().nullable(),
  domain: z.string(),
  domainOrder: z.number(),
  domainColor: z.string().nullable().optional(),
  domainBg: z.string().nullable().optional(),
  entityTypeId: z.string().nullable().optional(),
  completeness: z.enum(['HIGH', 'MEDIUM', 'LOW']).nullable().optional(),
  tier: z.enum(['CORE', 'SUPPORTING', 'EXECUTION_LOG']).nullable().optional(),
  code: z.string().optional(),
}).passthrough();

export type EnhancedTableInfo = z.infer<typeof enhancedTableInfoSchema>;
