/**
 * MDG 系统枚举常量
 *
 * 单一数据源（Single Source of Truth）：所有枚举值在此集中定义，
 * 禁止在其他位置硬编码枚举字符串。
 *
 * 每组枚举导出三件套：
 *   1. const 对象 — 枚举值引用（如 BomType.PRODUCT）
 *   2. type 类型 — 联合类型约束
 *   3. OPTIONS 数组 — 下拉 / 筛选 UI 渲染用（value + label）
 */

// ─── 1. BomType（BOM 类型）──────────────────────────────

export const BomType = {
  PRODUCT: 'PRODUCT',       // 产品BOM（Product BOM）
  PACKAGING: 'PACKAGING',   // 包装BOM（Packaging BOM）
} as const;

export type BomType = (typeof BomType)[keyof typeof BomType];

export const BOM_TYPE_OPTIONS = [
  { value: BomType.PRODUCT, label: '产品BOM' },
  { value: BomType.PACKAGING, label: '包装BOM' },
] as const;

// ─── 1a. BomLineSourceType（BOM 行物料引用源类型）────────

export const BomLineSourceType = {
  ITEM: 'ITEM',
  CATEGORY: 'CATEGORY',
  TREE_NODE: 'TREE_NODE',
} as const;

export type BomLineSourceType = (typeof BomLineSourceType)[keyof typeof BomLineSourceType];

export const BOM_LINE_SOURCE_TYPE_OPTIONS = [
  { value: BomLineSourceType.ITEM, label: '具体物料' },
  { value: BomLineSourceType.CATEGORY, label: '物料分类' },
  { value: BomLineSourceType.TREE_NODE, label: '物料树节点' },
] as const;

// ─── 2. AttributeDataType（实体属性数据类型 — 完整类型系统）──

export const AttributeDataType = {
  TEXT: 'TEXT',
  INTEGER: 'INTEGER',
  NUMBER: 'NUMBER',
  BOOLEAN: 'BOOLEAN',
  ENUM: 'ENUM',
  DATE: 'DATE',
  DATETIME: 'DATETIME',
  JSON: 'JSON',
  REFERENCE: 'REFERENCE',
} as const;

export type AttributeDataType =
  (typeof AttributeDataType)[keyof typeof AttributeDataType];

export const ATTRIBUTE_DATA_TYPE_OPTIONS = [
  { value: AttributeDataType.TEXT, label: '文本' },
  { value: AttributeDataType.INTEGER, label: '整数' },
  { value: AttributeDataType.NUMBER, label: '小数' },
  { value: AttributeDataType.DATE, label: '日期' },
  { value: AttributeDataType.DATETIME, label: '日期时间' },
  { value: AttributeDataType.BOOLEAN, label: '布尔' },
  { value: AttributeDataType.ENUM, label: '枚举' },
  { value: AttributeDataType.REFERENCE, label: '引用' },
  { value: AttributeDataType.JSON, label: 'JSON 对象' },
] as const;

/** AttributeDataType → JSON Schema { type, format? } 正向映射（单一真相源） */
export const ATTRIBUTE_DATA_TYPE_SCHEMA_MAP: Record<
  AttributeDataType,
  { type: string; format?: string }
> = {
  [AttributeDataType.TEXT]: { type: 'string' },
  [AttributeDataType.INTEGER]: { type: 'integer' },
  [AttributeDataType.NUMBER]: { type: 'number' },
  [AttributeDataType.BOOLEAN]: { type: 'boolean' },
  [AttributeDataType.ENUM]: { type: 'string' },
  [AttributeDataType.DATE]: { type: 'string', format: 'date' },
  [AttributeDataType.DATETIME]: { type: 'string', format: 'date-time' },
  [AttributeDataType.JSON]: { type: 'object' },
  [AttributeDataType.REFERENCE]: { type: 'string' },
};

/** AttributeDataType → 中文标签映射（表格列渲染用） */
export const ATTRIBUTE_DATA_TYPE_LABELS: Record<AttributeDataType, string> = {
  [AttributeDataType.TEXT]: '文本',
  [AttributeDataType.INTEGER]: '整数',
  [AttributeDataType.NUMBER]: '小数',
  [AttributeDataType.BOOLEAN]: '布尔',
  [AttributeDataType.ENUM]: '枚举',
  [AttributeDataType.DATE]: '日期',
  [AttributeDataType.DATETIME]: '日期时间',
  [AttributeDataType.JSON]: 'JSON',
  [AttributeDataType.REFERENCE]: '引用',
};

// ─── 3. CharacteristicDataType（特征数据类型 — 属性数据类型子集）──

export const CharacteristicDataType = {
  ENUM: 'ENUM',
  NUMBER: 'NUMBER',
  INTEGER: 'INTEGER',
  TEXT: 'TEXT',
  BOOLEAN: 'BOOLEAN',
} as const;

export type CharacteristicDataType =
  (typeof CharacteristicDataType)[keyof typeof CharacteristicDataType];

export const CHARACTERISTIC_DATA_TYPE_OPTIONS = [
  { value: CharacteristicDataType.ENUM, label: '枚举' },
  { value: CharacteristicDataType.NUMBER, label: '数值' },
  { value: CharacteristicDataType.INTEGER, label: '整数' },
  { value: CharacteristicDataType.TEXT, label: '文本' },
  { value: CharacteristicDataType.BOOLEAN, label: '布尔' },
] as const;

// ─── 4. AttributeRole（属性角色 — 实体属性通用）──────────────

export const AttributeRole = {
  FIXED: 'FIXED',
  VARIANT: 'VARIANT',
  DERIVED: 'DERIVED',
  /** 定义时即由公式计算确定、全规格共享的固定属性（区别于 DERIVED：COMPUTED 在物料定义阶段确定，不随下单动态变化） */
  COMPUTED: 'COMPUTED',
} as const;

export type AttributeRole =
  (typeof AttributeRole)[keyof typeof AttributeRole];

export const ATTRIBUTE_ROLE_OPTIONS = [
  { value: AttributeRole.FIXED, label: '固定属性' },
  { value: AttributeRole.VARIANT, label: '变体属性' },
  { value: AttributeRole.DERIVED, label: '派生属性' },
  { value: AttributeRole.COMPUTED, label: '计算固定' },
] as const;

// ─── 5. InputMode（输入方式）──────────────────────────────

export const InputMode = {
  REQUIRED: 'REQUIRED',
  OPTIONAL: 'OPTIONAL',
  READONLY: 'READONLY',
  HIDDEN: 'HIDDEN',
} as const;

export type InputMode = (typeof InputMode)[keyof typeof InputMode];

export const INPUT_MODE_OPTIONS = [
  { value: InputMode.REQUIRED, label: '必填' },
  { value: InputMode.OPTIONAL, label: '选填' },
  { value: InputMode.READONLY, label: '只读' },
  { value: InputMode.HIDDEN, label: '隐藏' },
] as const;

// ─── 6. SyncStatus（同步状态）────────────────────────────

export const SyncStatus = {
  PENDING: 'PENDING',
  SUCCESS: 'SUCCESS',
  FAILED: 'FAILED',
} as const;

export type SyncStatus = (typeof SyncStatus)[keyof typeof SyncStatus];

export const SYNC_STATUS_OPTIONS = [
  { value: SyncStatus.PENDING, label: '待处理' },
  { value: SyncStatus.SUCCESS, label: '成功' },
  { value: SyncStatus.FAILED, label: '失败' },
] as const;

// ─── 7. NotificationStatus（通知状态）────────────────────

export const NotificationStatus = {
  UNREAD: 'UNREAD',
  READ: 'READ',
  PROCESSED: 'PROCESSED',
  DISMISSED: 'DISMISSED',
} as const;

export type NotificationStatus =
  (typeof NotificationStatus)[keyof typeof NotificationStatus];

export const NOTIFICATION_STATUS_OPTIONS = [
  { value: NotificationStatus.UNREAD, label: '未读' },
  { value: NotificationStatus.READ, label: '已读' },
  { value: NotificationStatus.PROCESSED, label: '已处理' },
  { value: NotificationStatus.DISMISSED, label: '已忽略' },
] as const;

// ─── 8. TenantStatus（租户状态）──────────────────────────

export const TenantStatus = {
  PENDING_APPROVAL: 'PENDING_APPROVAL',
  ACTIVE: 'ACTIVE',
  REJECTED: 'REJECTED',
  SUSPENDED: 'SUSPENDED',
} as const;

export type TenantStatus =
  (typeof TenantStatus)[keyof typeof TenantStatus];

export const TENANT_STATUS_OPTIONS = [
  { value: TenantStatus.PENDING_APPROVAL, label: '待审批' },
  { value: TenantStatus.ACTIVE, label: '已激活' },
  { value: TenantStatus.REJECTED, label: '已驳回' },
  { value: TenantStatus.SUSPENDED, label: '已停用' },
] as const;

// ─── 9. IamSyncStatus（IAM 同步状态）─────────────────────

export const IamSyncStatus = {
  NOT_SYNCED: 'NOT_SYNCED',
  SYNCED: 'SYNCED',
  FAILED: 'FAILED',
} as const;

export type IamSyncStatus =
  (typeof IamSyncStatus)[keyof typeof IamSyncStatus];

export const IAM_SYNC_STATUS_OPTIONS = [
  { value: IamSyncStatus.NOT_SYNCED, label: '未同步' },
  { value: IamSyncStatus.SYNCED, label: '已同步' },
  { value: IamSyncStatus.FAILED, label: '同步失败' },
] as const;

// ─── 10. SubscriptionUsage（订阅使用模式）──────────────────

export const SubscriptionUsage = {
  PRIMARY: 'PRIMARY',
  REFERENCE: 'REFERENCE',
} as const;

export type SubscriptionUsage =
  (typeof SubscriptionUsage)[keyof typeof SubscriptionUsage];

export const SUBSCRIPTION_USAGE_OPTIONS = [
  { value: SubscriptionUsage.PRIMARY, label: '数据生产者' },
  { value: SubscriptionUsage.REFERENCE, label: '只读引用' },
] as const;

// ─── 11. CodegenStrategy（代码生成策略）────────────────────

export const CodegenStrategy = {
  FULL_CRUD: 'FULL_CRUD',
  READ_CLIENT: 'READ_CLIENT',
  SKIP: 'SKIP',
} as const;

export type CodegenStrategy =
  (typeof CodegenStrategy)[keyof typeof CodegenStrategy];

export const CODEGEN_STRATEGY_OPTIONS = [
  { value: CodegenStrategy.FULL_CRUD, label: '完整增删改查' },
  { value: CodegenStrategy.READ_CLIENT, label: '只读客户端' },
  { value: CodegenStrategy.SKIP, label: '跳过' },
] as const;