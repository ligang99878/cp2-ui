/**
 * MDM 实体关联类型定义
 *
 * 后端 Prisma include 返回的嵌套关联对象类型。
 * 消除前端 `as Record<string, unknown>` 类型逃逸，提供编译期属性访问安全。
 */

// ── 通用命名引用（多数关联对象只需 id + code + name） ──────────────

/** 带名称的引用对象（category / operationType / workCenter 等通用） */
export interface NamedRef {
  id: string;
  code?: string;
  name: string;
}

/** 计量单位引用对象（额外包含 symbol） */
export interface UnitRef {
  id: string;
  code: string;
  name: string;
  symbol?: string | null;
}

// ── 物料（Item）详情及关联 ────────────────────────────────────────

/** 物料详情 API 响应类型（GET /api/items/:id/detail） */
export interface ItemDetailResponse {
  id: string;
  code: string;
  name?: string;
  commonName?: string;
  standardName?: string;
  specification?: string;
  description?: string;
  isActive: boolean;
  status?: string;
  categoryId?: string;
  categoryName?: string;
  baseUnitId?: string;
  category?: NamedRef | null;
  baseUnit?: UnitRef | null;
  itemCharacteristics?: ItemCharacteristicRecord[];
  createdAt?: string;
  updatedAt?: string;
}

/** 物料特征绑定记录（junction table + include characteristic） */
export interface ItemCharacteristicRecord {
  id: string;
  itemId: string;
  characteristicId: string;
  role: 'FIXED' | 'VARIANT' | 'DERIVED';
  value: string | null;
  inputMode: string | null;
  sortOrder: number;
  isActive: boolean;
  characteristic: {
    id: string;
    code: string;
    name: string;
    dataType: string;
    unit?: UnitRef | null;
    options?: Array<{ id: string; valueCode: string; valueDisplay: string; sortOrder: number }>;
    allowedRoles?: string[];
    defaultRole?: string | null;
  };
}

// ── BOM 关联 ──────────────────────────────────────────────────────

/** BOM 摘要（GET /api/items/:id/related-boms） */
export interface BomSummary {
  id: string;
  code?: string;
  name?: string;
  bomType?: string;
  lines?: Array<{ lineNumber: number; segment: string }>;
  [key: string]: unknown;
}

// ── 设备（Equipment）详情 ─────────────────────────────────────────

/** 设备详情 API 响应类型 */
export interface EquipmentDetailResponse {
  id: string;
  code: string;
  name?: string;
  specification?: string;
  description?: string;
  isActive: boolean;
  sortOrder?: number;
  workCenterId?: string;
  workCenterName?: string;
  workCenter?: NamedRef | null;
  createdAt?: string;
  updatedAt?: string;
}

// ── 工序（Operation）行数据 ───────────────────────────────────────

/** 工序列表行数据（AG Grid / 详情面板） */
export interface OperationRow {
  id: string;
  code: string;
  name?: string;
  durationMinutes?: number;
  setupMinutes?: number;
  costPerUnit?: number;
  publishStatus?: string;
  operationTypeId?: string;
  operationType?: NamedRef | null;
  workCenterId?: string;
  workCenter?: NamedRef | null;
  isActive?: boolean;
  [key: string]: unknown;
}

/** 工序详情中的反向引用 */
export interface OperationReference {
  entity: string;
  field: string;
  count: number;
  items?: Array<{ id: string; code?: string; name?: string }>;
}

// ── 工作中心详情 ──────────────────────────────────────────────────

/** 工作中心详情 API 响应类型 */
export interface WorkCenterDetailResponse {
  id: string;
  code: string;
  name?: string;
  description?: string;
  isActive: boolean;
  sortOrder?: number;
  equipments?: Array<NamedRef & { specification?: string }>;
  operations?: Array<NamedRef & { durationMinutes?: number }>;
  createdAt?: string;
  updatedAt?: string;
}

// ── 计量单位 ──────────────────────────────────────────────────────

/** 计量单位摘要 */
export interface UnitOfMeasureItem {
  id: string;
  code: string;
  name: string;
  symbol?: string | null;
  [key: string]: unknown;
}

// ── 单位换算 ──────────────────────────────────────────────────────

/** 单位换算记录（含关联单位） */
export interface UnitConversionRecord {
  id: string;
  fromUnitId: string;
  toUnitId: string;
  factor: number;
  fromUnit?: UnitRef | null;
  toUnit?: UnitRef | null;
  [key: string]: unknown;
}

// ── 合作伙伴 / 客户 / 供应商 / 外协商 ───────────────────────────

/** 业务伙伴详情通用结构 */
export interface PartnerDetailResponse {
  id: string;
  code?: string;
  name?: string;
  company_name?: string;
  partnerType?: string;
  isActive?: boolean;
  contactName?: string;
  contactPhone?: string;
  [key: string]: unknown;
}

// ── OMS 订单明细 ─────────────────────────────────────────────────

/** OMS 订单行项（用于发货/改交期等 Modal） */
export interface OrderItemRecord {
  id: string;
  status?: string;
  quantity?: number;
  deliveryDate?: string;
  deliveryDiscount?: number;
  materialType?: string;
  materialName?: string;
  sizeSpec?: string;
  quantityUnit?: string;
  subsystem_set_qty?: Record<string, number> | null;
  [key: string]: unknown;
}

/** OMS 订单摘要（含 items 嵌套） */
export interface OrderRecord {
  id: string;
  orderNo?: string;
  partnerName?: string;
  partnerBrandName?: string;
  status?: string;
  deliveryDate?: string;
  deliveryDiscount?: number;
  dealAmount?: number;
  items?: OrderItemRecord[];
  [key: string]: unknown;
}
