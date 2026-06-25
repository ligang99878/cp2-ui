/**
 * UI 工坊 — MDM（主数据管理）Mock
 */
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { buildMockResponse, paginate, getUrl, isMutation, mutationSuccess, fmtDatetime, addDays } from './mock-helpers';

const CATEGORIES = [
  { id: 'cat-1', name: '幕墙玻璃', parentId: null, level: 1, children: [] },
  { id: 'cat-2', name: '门窗玻璃', parentId: null, level: 1, children: [] },
  { id: 'cat-3', name: '夹胶玻璃', parentId: null, level: 1, children: [] },
  { id: 'cat-4', name: '中空玻璃', parentId: null, level: 1, children: [] },
];

const ITEMS = Array.from({ length: 10 }).map((_, i) => ({
  id: `item-${i}`,
  name: ['白玻-5mm', '白玻-6mm', '白玻-8mm', 'Low-E-6mm', '钢化玻璃-5mm', '钢化玻璃-8mm', '夹胶玻璃-6+0.76+6', '中空玻璃-5+12A+5', '防火玻璃-12mm', '彩釉玻璃-6mm'][i],
  code: `MAT-${String(i + 1).padStart(4, '0')}`,
  categoryId: `cat-${(i % 4) + 1}`,
  itemType: i < 5 ? 'raw' : 'finished',
  unit: '㎡',
  status: 'active',
  specifications: `${(5 + i).toFixed(0)}mm`,
  createdAt: fmtDatetime(addDays(new Date(), -60 + i * 5)),
}));

const BOMS = Array.from({ length: 5 }).map((_, i) => ({
  id: `bom-${i}`,
  name: `BOM-${['中空玻璃A型', '夹胶玻璃B型', '幕墙玻璃C型', '门窗玻璃D型', '防火玻璃E型'][i]}`,
  code: `BOM-${String(i + 1).padStart(4, '0')}`,
  itemId: `item-${i + 5}`,
  itemName: ITEMS[i + 5]?.name,
  status: ['published', 'draft', 'published', 'archived', 'draft'][i],
  layerCount: [2, 2, 3, 2, 1][i],
  version: '1.0',
  createdAt: fmtDatetime(addDays(new Date(), -40 + i * 5)),
}));

const OPERATIONS = Array.from({ length: 6 }).map((_, i) => ({
  id: `op-${i}`,
  name: ['切割', '磨边', '钻孔', '钢化', '中空合片', '夹胶'][i],
  code: `OP-${String(i + 1).padStart(3, '0')}`,
  sequence: i + 1,
  category: '玻璃加工',
  isOutsourced: false,
}));

const UNITS = [
  { id: 'u-1', name: '平方米', symbol: '㎡', type: 'area' },
  { id: 'u-2', name: '毫米', symbol: 'mm', type: 'length' },
  { id: 'u-3', name: '片', symbol: '片', type: 'count' },
  { id: 'u-4', name: '千克', symbol: 'kg', type: 'weight' },
];

const CHAR_BINDINGS = Array.from({ length: 8 }).map((_, i) => ({
  id: `cb-${i}`,
  characteristicId: `char-${(i % 3) + 1}`,
  characteristicName: ['颜色', '厚度', '透光率', '强度', '耐火等级', '表面处理', '尺寸公差', '包装方式'][i],
  entityTypeId: `et-${(i % 2) + 1}`,
  entityTypeName: i % 2 === 0 ? '物料' : '工序',
  isActive: i !== 3,
  isRequired: i < 4,
  sortOrder: i + 1,
  createdAt: fmtDatetime(addDays(new Date(), -30 + i)),
}));

const CHAR_OPTIONS = Array.from({ length: 12 }).map((_, i) => ({
  id: `co-${i}`,
  characteristicId: `char-${(i % 3) + 1}`,
  name: ['透明', '绿色', '蓝色', '灰色', '棕色', '超白', '5mm', '6mm', '8mm', '10mm', '12mm', '15mm'][i],
  code: `OPT-${String(i + 1).padStart(3, '0')}`,
  status: 'active',
  sortOrder: i + 1,
}));

const ITEM_DETAILS = ITEMS.map((item) => ({
  ...item,
  description: `${item.name} 标准规格产品`,
  minStock: 100,
  maxStock: 5000,
  safetyStock: 200,
  reorderPoint: 500,
  leadTime: 7,
  supplierId: `bp-${(Number(item.id.split('-')[1]) % 8)}`,
  supplierName: ['华发地产', '万科集团', '碧桂园', '保利地产', '龙湖地产', '中海地产', '华润置地', '金地集团'][Number(item.id.split('-')[1]) % 8],
  attributes: [
    { key: '颜色', value: ['透明', '绿色', '蓝色'][Number(item.id.split('-')[1]) % 3] },
    { key: '厚度', value: item.specifications },
    { key: '产地', value: '成都' },
  ],
  createdAt: item.createdAt,
  updatedAt: fmtDatetime(addDays(new Date(), -5)),
}));

const BOM_TEMPLATES = Array.from({ length: 3 }).map((_, i) => ({
  id: `bt-${i}`,
  name: ['标准中空玻璃模板', '夹胶玻璃模板', '钢化玻璃模板'][i],
  code: `BT-${String(i + 1).padStart(4, '0')}`,
  description: `BOM 模板描述-${i + 1}`,
  schema: {
    version: '1.0',
    steps: [
      { name: '原材料准备', type: 'input' },
      { name: '加工工序', type: 'process' },
      { name: '质检', type: 'qc' },
    ],
  },
  status: 'active',
  createdAt: fmtDatetime(addDays(new Date(), -60 + i * 10)),
}));

export function handleMdm(config: InternalAxiosRequestConfig<unknown>): AxiosResponse<unknown> | undefined {
  const url = getUrl(config);

  const mdmPatterns = [
    '/api/items', '/api/boms', '/api/item-categories',
    '/api/operations', '/api/operation-types', '/api/units-of-measure',
    '/api/characteristics', '/api/char-bindings', '/api/characteristic-options',
    '/api/work-centers', '/api/equipments',
    '/api/entity-types', '/api/domain-contracts',
    '/api/database-tables', '/api/industries',
    '/api/platform/', '/api/tenant-mdm/',
    '/api/admin/', '/tenant-settings', '/tenant-memberships',
    '/mdm-management', '/base-parameters', '/manufacturing-resources',
    '/governance', '/computation',
    '/characteristics', '/reference-data', '/business-rules',
    '/items', '/boms', '/attribute-config',
  ];

  // 排除其他域已处理的模式
  const excludePatterns = ['/finance/', '/qm/', '/oa/', '/sales-orders', '/order-pieces', '/production-orders'];
  if (excludePatterns.some(p => url.includes(p))) return undefined;
  if (!mdmPatterns.some(p => url.includes(p))) return undefined;

  if (isMutation(config)) return mutationSuccess(config);

  if (url.includes('/item-categories/tree') || url.includes('/item-categories')) return buildMockResponse(config, { data: CATEGORIES });
  if (url.includes('/items')) return buildMockResponse(config, paginate(ITEMS, config.params));
  if (url.includes('/boms')) return buildMockResponse(config, paginate(BOMS, config.params));
  if (url.includes('/operations') || url.includes('/operation-types')) return buildMockResponse(config, { data: OPERATIONS });
  if (url.includes('/units-of-measure')) return buildMockResponse(config, paginate(UNITS, config.params));
  if (url.includes('/entity-types')) return buildMockResponse(config, paginate([], config.params));
  if (url.includes('/domain-contracts')) return buildMockResponse(config, { data: [] });
  if (url.includes('/database-tables')) return buildMockResponse(config, paginate([], config.params));
  if (url.includes('/characteristics')) return buildMockResponse(config, paginate([], config.params));
  if (url.includes('/char-bindings/by-characteristic')) return buildMockResponse(config, { data: CHAR_BINDINGS.slice(0, 4) });
  if (url.includes('/char-bindings')) return buildMockResponse(config, paginate(CHAR_BINDINGS, config.params));
  if (url.includes('/characteristic-options')) return buildMockResponse(config, paginate(CHAR_OPTIONS, config.params));
  if (url.includes('/tenant-settings')) return buildMockResponse(config, { settings: {} });
  if (url.includes('/tenant-mdm/')) return buildMockResponse(config, { data: {} });
  if (url.includes('/admin/dashboard')) return buildMockResponse(config, { totalUsers: 10, totalTenants: 3, activeOrders: 25 });

  // 物料详情（/api/items/:id/detail 或 /api/items/:id）
  const itemDetailMatch = url.match(/\/items\/([^/]+)\/detail/);
  if (itemDetailMatch) {
    const item = ITEM_DETAILS.find((it) => it.id === itemDetailMatch[1]);
    return buildMockResponse(config, item ?? ITEM_DETAILS[0]);
  }
  const itemMatch = url.match(/\/items\/([^/]+)$/);
  if (itemMatch) {
    const item = ITEM_DETAILS.find((it) => it.id === itemMatch[1]);
    return buildMockResponse(config, item ?? ITEM_DETAILS[0]);
  }

  // BOM 模板 schema
  const bomTemplateMatch = url.match(/\/bom-templates\/([^/]+)\/schema/);
  if (bomTemplateMatch) {
    const template = BOM_TEMPLATES.find((t) => t.id === bomTemplateMatch[1]);
    return buildMockResponse(config, template?.schema ?? BOM_TEMPLATES[0]?.schema);
  }
  if (url.includes('/bom-templates')) return buildMockResponse(config, paginate(BOM_TEMPLATES, config.params));

  // 销售订单可处理物料
  if (url.includes('/sales-orders/items/processable')) return buildMockResponse(config, paginate(ITEMS.slice(0, 5), config.params));

  // 外部分类
  if (url.includes('/external/v1/categories/operations')) return buildMockResponse(config, { data: OPERATIONS });

  return buildMockResponse(config, paginate(ITEMS, config.params));
}
