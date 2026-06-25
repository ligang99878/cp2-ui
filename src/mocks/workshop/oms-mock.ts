/**
 * UI 工坊 — OMS（销售管理）Mock
 *
 * 覆盖订单工作台（AgGridCrudPage）的完整 41 列字段，
 * 以及订单明细视图（Item View）39 列、伙伴查询、订单设置。
 */
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { buildMockResponse, paginate, getUrl, isMutation, mutationSuccess, fmtDate, fmtDatetime, addDays } from './mock-helpers';

// ── 常量 ──────────────────────────────────────────────────────

const PARTNERS = [
  { id: 'bp-0', name: '华发地产', code: 'BP-0001', shortName: '华发', contactPerson: '张建国', phone: '13800138001', brand: '华发幕墙' },
  { id: 'bp-1', name: '万科集团', code: 'BP-0002', shortName: '万科', contactPerson: '李明辉', phone: '13900139002', brand: '万科精装' },
  { id: 'bp-2', name: '碧桂园', code: 'BP-0003', shortName: '碧桂园', contactPerson: '王晓东', phone: '13700137003', brand: '碧桂优品' },
  { id: 'bp-3', name: '保利地产', code: 'BP-0004', shortName: '保利', contactPerson: '赵志强', phone: '13600136004', brand: '保利建材' },
  { id: 'bp-4', name: '龙湖地产', code: 'BP-0005', shortName: '龙湖', contactPerson: '孙丽华', phone: '13500135005', brand: '龙湖优选' },
  { id: 'bp-5', name: '中海地产', code: 'BP-0006', shortName: '中海', contactPerson: '周伟', phone: '13400134006', brand: '中海供应' },
  { id: 'bp-6', name: '华润置地', code: 'BP-0007', shortName: '华润', contactPerson: '吴芳', phone: '13300133007', brand: '华润建科' },
  { id: 'bp-7', name: '金地集团', code: 'BP-0008', shortName: '金地', contactPerson: '郑凯', phone: '13200132008', brand: '金地幕墙' },
];

const STATUSES = ['DRAFT', 'PENDING', 'PRODUCTION_CONFIRM', 'PREPARING', 'PRODUCING', 'PRODUCED', 'WAREHOUSED', 'PENDING_SORT', 'PENDING_SHIP', 'SHIPPED', 'RECEIVED', 'COMPLETED', 'ARCHIVED', 'VOIDED'] as const;
const SETTLEMENT = ['EXEMPT', 'UNSETTLED', 'SETTLED'] as const;
const ORDER_TYPES = ['工程单', '零售单', '样品单'];
const CREATORS = ['陈主管', '李销售', '王经理', '赵客服', '刘助理'];

function genOrders(count = 12) {
  return Array.from({ length: count }).map((_, i) => {
    const partner = PARTNERS[i % PARTNERS.length]!;
    const status = STATUSES[i % STATUSES.length]!;
    const settlement = SETTLEMENT[i % SETTLEMENT.length]!;
    const orderType = ORDER_TYPES[i % ORDER_TYPES.length]!;
    const creator = CREATORS[i % CREATORS.length]!;

    const qty = 20 + i * 15;
    const unitPrice = 180 + (i % 5) * 45;
    const dealAmount = qty * unitPrice;
    const discount = Math.round(dealAmount * 0.05);
    const deposit = Math.round(dealAmount * 0.3);
    const estCost = Math.round(dealAmount * 0.65);
    const receivedDeposit = i % 3 === 0 ? deposit : 0;
    const receivedAmount = i % 2 === 0 ? Math.round(dealAmount * 0.5) : 0;
    const pendingAmount = dealAmount - receivedDeposit - receivedAmount;
    const marginPct = Number(((dealAmount - estCost) / dealAmount * 100).toFixed(1));

    return {
      id: `so-${i}`,
      tenantId: 'tenant-mock-001',
      orderNo: `SO-${String(2026000 + i)}`,
      partnerId: partner.id,
      partnerName: partner.name,
      partnerBrandId: `brand-${i % PARTNERS.length}`,
      partnerBrandName: partner.brand,
      liaisonName: partner.contactPerson,
      status,
      settlementStatus: settlement,
      progressPct: status === 'PREPARING' ? 10 : status === 'PRODUCING' ? 55 : status === 'PRODUCED' ? 90 : status === 'COMPLETED' ? 100 : 0,

      // 基本信息
      contactPerson: partner.contactPerson,
      contactPhone: partner.phone,
      deliveryDate: fmtDate(addDays(new Date(), 7 + i * 3)),
      orderType,
      priceExecStd: i % 2 === 0 ? 'TAX_INCLUDED' : 'TAX_EXCLUDED',
      taxRate: 13,
      minMeasureUnit: '片',

      // 数量
      quantity: qty,
      quantityUnit: '片',
      measure: Number((qty * 1.2).toFixed(2)),
      measureUnit: '㎡',
      weight: Number((qty * 8.5).toFixed(1)),
      weightUnit: 'kg',
      replenishCount: i % 5 === 0 ? 1 : 0,

      // 定价
      standardPrice: unitPrice,
      customerDiscount: discount,
      deliveryDiscount: i % 4 === 0 ? 500 : 0,
      voidDiscount: 0,
      dealAmount: dealAmount - discount,
      deposit,

      // 结算
      relatedReceiptAmount: 0,
      settlementAmount: settlement === 'SETTLED' ? dealAmount - discount : 0,

      // 成本与毛利
      estimatedCost: estCost,
      replenishCost: i % 5 === 0 ? 800 : 0,
      totalEstimatedCost: estCost + (i % 5 === 0 ? 800 : 0),
      estimatedGrossMargin: marginPct,

      // 收款
      receivedDeposit,
      receivedAmount,
      pendingAmount: pendingAmount > 0 ? pendingAmount : 0,

      // 附件 & 备注
      attachments: i % 3 === 0 ? [{ name: '合同扫描件.pdf', url: '#' }] : [],
      remark: i % 2 === 0 ? `${partner.name}三期幕墙工程` : '',

      // 审计
      createdBy: creator,
      createdAt: fmtDatetime(addDays(new Date(), -30 + i * 2)),
      submittedBy: status !== 'DRAFT' ? creator : null,
      submittedAt: status !== 'DRAFT' ? fmtDatetime(addDays(new Date(), -28 + i * 2)) : null,
      approvedBy: ['PRODUCTION_CONFIRM', 'PREPARING', 'PRODUCING', 'PRODUCED', 'WAREHOUSED', 'COMPLETED', 'SHIPPED', 'RECEIVED'].includes(status) ? '王经理' : null,
      approvedAt: ['PRODUCTION_CONFIRM', 'PREPARING', 'PRODUCING', 'PRODUCED', 'WAREHOUSED', 'COMPLETED', 'SHIPPED', 'RECEIVED'].includes(status) ? fmtDatetime(addDays(new Date(), -25 + i * 2)) : null,
      archivedBy: status === 'ARCHIVED' ? '系统' : null,
      archivedAt: status === 'ARCHIVED' ? fmtDatetime(addDays(new Date(), -5)) : null,
      cancelledBy: status === 'VOIDED' ? creator : null,
      cancelledAt: status === 'VOIDED' ? fmtDatetime(addDays(new Date(), -10)) : null,
      updatedAt: fmtDatetime(addDays(new Date(), -5 + i)),
    };
  });
}

// ── 订单明细（Item View）──

const MATERIALS = [
  { name: '白玻-5mm', fullName: '白玻5mm钢化', shortName: '白5钢', categoryId: 'cat-1', categoryName: '幕墙玻璃' },
  { name: '白玻-6mm', fullName: '白玻6mm钢化', shortName: '白6钢', categoryId: 'cat-1', categoryName: '幕墙玻璃' },
  { name: 'Low-E-6mm', fullName: 'Low-E 6mm双银钢化', shortName: 'LE6双钢', categoryId: 'cat-2', categoryName: '门窗玻璃' },
  { name: '钢化玻璃-8mm', fullName: '白玻8mm钢化', shortName: '白8钢', categoryId: 'cat-1', categoryName: '幕墙玻璃' },
  { name: '夹胶玻璃-6+0.76+6', fullName: '6+0.76PVB+6夹胶钢化', shortName: '夹6+6', categoryId: 'cat-3', categoryName: '夹胶玻璃' },
  { name: '中空玻璃-5+12A+5', fullName: '5+12A+5中空双玻', shortName: '中空5+5', categoryId: 'cat-4', categoryName: '中空玻璃' },
];

function genOrderItems(count = 30) {
  return Array.from({ length: count }).map((_, i) => {
    const orderIdx = i % 12;
    const mat = MATERIALS[i % MATERIALS.length]!;
    const partner = PARTNERS[orderIdx % PARTNERS.length]!;
    const qty = 3 + (i % 5) * 2;
    const width = 1200 + (i % 10) * 100;
    const height = 800 + (i % 8) * 100;
    const unitPrice = 180 + (i % 5) * 45;
    const materialStdPrice = unitPrice * qty;

    return {
      id: `soi-${i}`,
      tenantId: 'tenant-mock-001',
      orderId: `so-${orderIdx}`,
      // 订单级冗余字段
      orderNo: `SO-${String(2026000 + orderIdx)}`,
      orderPartnerName: partner.name,
      orderBrandName: partner.brand,
      orderStatus: STATUSES[orderIdx % STATUSES.length]!,
      orderSettlementStatus: SETTLEMENT[orderIdx % SETTLEMENT.length]!,
      orderRemark: orderIdx % 2 === 0 ? `${partner.name}三期幕墙工程` : '',
      orderAttachments: [],

      // 物料
      materialType: mat.categoryName,
      materialTypeId: mat.categoryId,
      materialName: mat.name,
      materialFullName: mat.fullName,
      materialShortName: mat.shortName,

      // 数量 & 尺寸
      status: i % 3 === 0 ? 'completed' : 'pending',
      replenishCount: i % 7 === 0 ? 1 : 0,
      sizeSpec: JSON.stringify({ width, height }),
      quantity: qty,
      quantityUnit: '片',
      actualMeasure: Number((qty * width * height / 1000000).toFixed(2)),
      measure: Number((qty * width * height / 1000000).toFixed(2)),
      measureUnit: '㎡',
      weight: Number((qty * width * height * 0.0025 / 1000).toFixed(1)),

      // 工艺 & 包装
      materialExtFields: JSON.stringify({
        priority: { label: '优先级', value: ['加急', '普通', '常规'][i % 3] },
        color: { label: '颜色', value: '透明' },
      }),
      craftProcess: JSON.stringify([
        { craftName: '切割' },
        { craftName: '磨边' },
        { craftName: '钢化' },
      ]),
      packageProcess: JSON.stringify([
        { craftName: '木箱包装' },
      ]),

      // 定价
      materialStdUnitPrice: unitPrice,
      materialStdPrice,
      materialCustUnitPrice: unitPrice - 10,
      materialCustPrice: (unitPrice - 10) * qty,
      craftStdPrice: 25 * qty,
      craftCustPrice: 20 * qty,
      packageStdPrice: 15 * qty,
      packageCustPrice: 12 * qty,
      standardPrice: unitPrice,
      customerDiscount: Math.round(materialStdPrice * 0.05),
      deliveryDiscount: 0,
      voidDiscount: 0,
      dealAmount: materialStdPrice - Math.round(materialStdPrice * 0.05),

      // 成本
      materialEstCost: Math.round(materialStdPrice * 0.6),
      materialReplenishCost: 0,
      craftEstCost: Math.round(25 * qty * 0.7),
      craftAccidentCost: 0,
      packageEstCost: Math.round(15 * qty * 0.8),
      packageAccidentCost: 0,
      estimatedCost: Math.round((materialStdPrice + 25 * qty + 15 * qty) * 0.65),
      replenishCost: 0,

      // 其他
      deliveryDate: fmtDate(addDays(new Date(), 7 + orderIdx * 3)),
      receiverName: partner.contactPerson,
      receiverAddress: `${partner.name}三期项目部`,
      bizExtFields: null,
      subsystemSetQty: JSON.stringify({
        PREPARING: 0,
        PRODUCING: i % 3 === 1 ? qty : 0,
        PRODUCED: i % 3 === 0 ? qty : 0,
      }),
    };
  });
}

// ── 伙伴查询（下拉框）──

function genPartnerLookup() {
  return PARTNERS.map((p) => ({
    value: p.id,
    label: p.name,
    deliveryMethod: '工厂交货',
    priceExecStd: 'TAX_INCLUDED',
    taxRate: 13,
  }));
}

function genPartnerDetail(partnerId: string) {
  const p = PARTNERS.find((x) => x.id === partnerId) ?? PARTNERS[0]!;
  return {
    id: p.id,
    code: p.code,
    name: p.name,
    shortName: p.shortName,
    roles: ['customer'],
    contacts: [{ name: p.contactPerson, phone: p.phone, isPrimary: true }],
    customerData: { deliveryMethod: '工厂交货', priceExecStd: 'TAX_INCLUDED', taxRate: 13 },
    brands: [{ id: `brand-${p.id}`, code: `BR-${p.id}`, name: p.brand, extra: { priceExecStd: 'TAX_INCLUDED', taxRate: 13 } }],
    status: 'active',
  };
}

// ── 订单设置 ──

const ORDER_SETTINGS = {
  items: [
    {
      setting_key: 'order_type_list',
      setting_value: JSON.stringify({
        types: [
          { value: '工程单', label: '工程单' },
          { value: '零售单', label: '零售单' },
          { value: '样品单', label: '样品单' },
        ],
      }),
    },
    {
      setting_key: 'custom_product_fields',
      setting_value: JSON.stringify({ fields: [] }),
    },
  ],
};

// ── 数据实例 ──

const orders = genOrders();
const orderItems = genOrderItems();
const partnerLookup = genPartnerLookup();

// ── 标准价 ──

const STANDARD_PRICES = Array.from({ length: 6 }).map((_, i) => ({
  id: `sp-${i}`,
  itemName: MATERIALS[i]?.name ?? '',
  unitPrice: 180 + i * 45,
  unit: '㎡',
  effectiveDate: fmtDate(addDays(new Date(), -30)),
  expiryDate: fmtDate(addDays(new Date(), 365)),
  status: 'active',
}));

// ── Handler ──

export function handleOms(config: InternalAxiosRequestConfig<unknown>): AxiosResponse<unknown> | undefined {
  const url = getUrl(config);

  const omsPatterns = ['/sales-orders', '/oms/', '/pricing', '/ai-order', '/create-order', '/order-items'];
  const partnerPatterns = ['/business-partners', '/partners/lookup', '/partners/'];
  const isOms = omsPatterns.some(p => url.includes(p));
  const isPartner = partnerPatterns.some(p => url.includes(p));

  if (!isOms && !isPartner) return undefined;

  if (isMutation(config)) return mutationSuccess(config);

  // 伙伴
  if (url.includes('/partners/lookup')) return buildMockResponse(config, { data: partnerLookup });
  const partnerDetailMatch = url.match(/\/partners\/([^/?]+)$/);
  if (partnerDetailMatch) return buildMockResponse(config, genPartnerDetail(partnerDetailMatch[1] ?? ''));
  if (url.includes('/business-partners')) return buildMockResponse(config, paginate(PARTNERS, config.params));

  // 定价
  if (url.includes('/standard-prices')) return buildMockResponse(config, paginate(STANDARD_PRICES, config.params));
  if (url.includes('/customer-agreements')) return buildMockResponse(config, paginate([], config.params));
  if (url.includes('/simulator')) return buildMockResponse(config, { result: null, message: '模拟器就绪' });
  if (url.includes('/pricing')) return buildMockResponse(config, paginate(STANDARD_PRICES, config.params));

  // 订单明细（Item View）
  if (url.includes('/sales-order-items')) return buildMockResponse(config, paginate(orderItems, config.params));

  // 订单设置
  if (url.includes('/settings')) return buildMockResponse(config, ORDER_SETTINGS);

  // 订单详情
  const orderDetailMatch = url.match(/\/sales-orders\/([^/?]+)$/);
  if (orderDetailMatch) {
    const order = orders.find((o) => o.id === orderDetailMatch[1]);
    return buildMockResponse(config, order ?? orders[0]);
  }

  // 订单列表
  if (url.includes('/sales-orders')) return buildMockResponse(config, paginate(orders, config.params));

  return buildMockResponse(config, paginate(orders, config.params));
}
