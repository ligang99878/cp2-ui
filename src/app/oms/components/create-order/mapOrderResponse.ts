import type { AttachmentFile } from './OrderHeader';
import type { CreateOrderHeader, CreateOrderItem, MaterialTag, SpecialShapePricing } from './types';

// ── 值标准化工具函数 ────────────────────────────────────────────
// T-MDM 返回的枚举值格式可能与 OMS 枚举不一致（大小写/命名差异），统一标准化

/** 标准化配送方式为 OMS 枚举值 */
export function normalizeDeliveryMethod(value?: string): string {
  if (!value) return 'DELIVERY';
  const upper = value.toUpperCase();
  if (upper === 'DELIVERY' || upper === 'PICKUP') return upper;
  return 'DELIVERY';
}

/** 标准化价格执行标准为 OMS 枚举值 */
export function normalizePriceExecStd(value?: string): string {
  if (!value) return 'TAX_INCLUDED';
  const upper = value.toUpperCase();
  if (upper === 'TAX_INCLUDED' || upper === 'TAX_EXCLUDED') return upper;
  // 兼容 T-MDM 可能返回的简写格式
  const lc = value.toLowerCase();
  if (lc === 'inclusive' || lc === 'included') return 'TAX_INCLUDED';
  if (lc === 'exclusive' || lc === 'excluded') return 'TAX_EXCLUDED';
  return 'TAX_INCLUDED';
}

/** 将 GET /sales-orders/{id} 的 API 响应映射为 CreateOrderPage 表单数据 */
export function mapOrderResponseToFormData(o: Record<string, unknown>): {
  header: CreateOrderHeader;
  items: CreateOrderItem[];
  remark: string;
  attachments: AttachmentFile[];
  customerDiscount: number;
  deliveryDiscount: number;
} {
  const partnerId = o.partnerId ? String(o.partnerId) : undefined;

  const header: CreateOrderHeader = {
    partnerId,
    partnerName: (o.partnerName as string) || undefined,
    partnerBrandId: o.partnerBrandId ? String(o.partnerBrandId) : undefined,
    partnerBrandName: (o.partnerBrandName as string) || undefined,
    deliveryDate: (o.deliveryDate as string) || undefined,
    orderType: (o.orderType as string) || 'home',
    deliveryMethod: normalizeDeliveryMethod(o.deliveryMethod as string | undefined),
    priceExecStd: normalizePriceExecStd(o.priceExecStd as string | undefined),
    taxRate: o.taxRate != null ? Number(o.taxRate) : 13,
    enableMinMeasure: o.minMeasureUnit != null && Number(o.minMeasureUnit) > 0,
    minMeasureUnit: o.minMeasureUnit ? Number(o.minMeasureUnit) : 0.3,
    finishedPricingType: (o.finishedPricingType as string) || 'area',
    specialShapePricing: o.specialShapePricing as SpecialShapePricing | undefined,
  };

  const remark = (o.remark as string) || '';

  // 为后端返回的附件补充 uid（兼容 {name, size, url} 格式）
  const attachments: AttachmentFile[] = (Array.isArray(o.attachments) ? o.attachments : []).map(
    (att: Record<string, unknown>, idx: number) => ({
      uid: (att.uid as string) || `existing_${idx}_${Date.now()}`,
      name: (att.name as string) || `附件${idx + 1}`,
      size: Number(att.size || 0),
      url: (att.url as string) || undefined,
    }),
  );

  const customerDiscount = Number(o.customerDiscount || 0);
  const deliveryDiscount = Number(o.deliveryDiscount || 0);

  // 映射明细行
  const items: CreateOrderItem[] = ((o.items as Record<string, unknown>[]) || []).map((it: Record<string, unknown>) => {
    const extFields = it.materialExtFields as Record<string, unknown> | undefined;
    // 兼容新格式 {label, value} 读取 mdgItemId
    const mdgItemIdRaw = extFields?.mdgItemId;
    const mdgItemId = mdgItemIdRaw && typeof mdgItemIdRaw === 'object'
      ? (mdgItemIdRaw as { value?: string }).value
      : (mdgItemIdRaw as string | undefined);
    return {
      id: String(it.id),
      materialTag: ((it.materialTag as string) || 'raw_material') as MaterialTag,
      materialTypeId: it.materialTypeId ? String(it.materialTypeId) : undefined,
      materialTypeName: (it.materialType as string) || undefined,
      materialItemId: mdgItemId || undefined,
      materialName: (it.materialName as string) || '',
      sizeSpec: it.sizeSpec as Record<string, number> | undefined,
      quantity: Number(it.quantity || 1),
      quantityUnit: (it.quantityUnit as string) || '件',
      actualMeasure: it.actualMeasure ? Number(it.actualMeasure) : undefined,
      measure: it.measure ? Number(it.measure) : undefined,
      measureUnit: (it.measureUnit as string) || '件',
      unitPrice: Number(it.materialStdUnitPrice || 0),
      materialStdUnitPrice: Number(it.materialStdUnitPrice || 0),
      materialStdPrice: Number(it.materialStdPrice || 0),
      craftStdPrice: Number(it.craftStdPrice || 0),
      packageStdPrice: Number(it.packageStdPrice || 0),
      standardPrice: Number(it.standardPrice || 0),
      totalPrice: Number(it.dealAmount || 0),
      craftProcesses: ((it.crafts as Record<string, unknown>[]) || [])
        .filter((c) => Number(c.isPackage) === 0)
        .map((c) => ({ id: String(c.craftId || c.id), name: String(c.craftName || ''), unitPrice: Number(c.stdUnitPrice || 0), processId: c.processId ? String(c.processId) : undefined })),
      packageProcesses: ((it.crafts as Record<string, unknown>[]) || [])
        .filter((c) => Number(c.isPackage) === 1)
        .map((c) => ({ id: String(c.craftId || c.id), name: String(c.craftName || ''), unitPrice: Number(c.stdUnitPrice || 0), unit: c.unit ? String(c.unit) : undefined, processId: c.processId ? String(c.processId) : undefined })),
      bomItems: ((it.boms as Record<string, unknown>[]) || []).map((b) => ({
        slotKey: '',
        materialId: String(b.materialId || ''),
        materialName: String(b.materialName || ''),
        costUnitPrice: Number(b.costUnitPrice || 0),
        stdUnitPrice: Number(b.stdUnitPrice || 0),
        measureUnit: String(b.measureUnit || 'm²'),
        lossRate: Number(b.lossRate || 0),
      })),
      selected: false,
      extFields: (extFields as CreateOrderItem['extFields']) || undefined,
    };
  });

  return { header, items, remark, attachments, customerDiscount, deliveryDiscount };
}

// ── 主表比较 ────────────────────────────────────────────────────

/** 判断多个 header 的新增页面关键字段是否一致 */
export function areHeadersConsistent(headers: CreateOrderHeader[]): boolean {
  if (headers.length <= 1) return true;

  const COMPARE_KEYS: (keyof CreateOrderHeader)[] = [
    'partnerId', 'partnerBrandId', 'deliveryDate', 'orderType',
    'deliveryMethod', 'priceExecStd', 'taxRate', 'minMeasureUnit',
  ];

  const first = headers[0];
  for (let i = 1; i < headers.length; i++) {
    for (const key of COMPARE_KEYS) {
      const a = first![key];
      const b = headers[i]![key]!;
      // 两个都是空值视为一致
      if ((a == null || a === '') && (b == null || b === '')) continue;
      // 使用宽松比较以处理 number/string 差异（如 taxRate: 13 vs '13'）
       
      if (a != b) return false;
    }
  }
  return true;
}
