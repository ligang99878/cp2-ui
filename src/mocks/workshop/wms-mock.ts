/**
 * UI 工坊 — WMS（仓储管理）Mock
 */
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { buildMockResponse, paginate, getUrl, isMutation, mutationSuccess, fmtDate, fmtDatetime, addDays } from './mock-helpers';

const OUTBOUND_ORDERS = Array.from({ length: 6 }).map((_, i) => ({
  id: `ob-${i}`,
  tenantId: 'tenant-mock-001',
  outboundNo: `OB-${String(i + 1).padStart(4, '0')}`,
  orderNo: `SO-${String(2026000 + i)}`,
  customerName: ['华发地产', '万科集团', '碧桂园', '保利地产', '龙湖地产', '中海地产'][i],
  status: ['pending', 'picking', 'packed', 'shipped', 'delivered', 'pending'][i],
  totalPieces: 20 + i * 10,
  totalArea: Number((15.5 + i * 3.2).toFixed(2)),
  warehouseName: '主仓库',
  plannedShipDate: fmtDate(addDays(new Date(), i)),
  createdAt: fmtDatetime(addDays(new Date(), -5 + i)),
}));

const INVENTORY = Array.from({ length: 8 }).map((_, i) => ({
  id: `inv-${i}`,
  materialName: ['白玻-5mm', '白玻-6mm', '白玻-8mm', 'Low-E-6mm', '钢化玻璃-5mm', '钢化玻璃-8mm', '夹胶玻璃', '中空玻璃'][i],
  warehouseName: '主仓库',
  zoneName: `区域-${String.fromCharCode(65 + i)}`,
  quantity: 100 + i * 50,
  reservedQty: i * 10,
  availableQty: 100 + i * 40,
  unit: '㎡',
  lastUpdated: fmtDatetime(addDays(new Date(), -i)),
}));

const LOGISTICS = Array.from({ length: 5 }).map((_, i) => ({
  id: `log-${i}`,
  trackingNo: `TRK-${String(i + 1).padStart(6, '0')}`,
  outboundNo: `OB-${String(i + 1).padStart(4, '0')}`,
  carrier: ['顺丰', '德邦', '安能', '百世', '中通'][i],
  status: ['in_transit', 'delivered', 'pending', 'in_transit', 'delivered'][i],
  destination: ['北京', '上海', '广州', '深圳', '杭州'][i],
  estimatedArrival: fmtDate(addDays(new Date(), 2 + i)),
  createdAt: fmtDatetime(addDays(new Date(), -3 + i)),
}));

const PACKAGES = Array.from({ length: 4 }).map((_, i) => ({
  id: `pkg-${i}`,
  packageNo: `PKG-${String(i + 1).padStart(4, '0')}`,
  outboundNo: `OB-${String(i + 1).padStart(4, '0')}`,
  status: ['pending', 'packing', 'completed', 'shipped'][i],
  pieceCount: 5 + i * 3,
  weight: Number((50 + i * 20).toFixed(1)),
  dimensions: '1200x800x600',
}));

const PACKAGING_EXECUTIONS = Array.from({ length: 5 }).map((_, i) => ({
  id: `pe-${i}`,
  processName: ['切割', '磨边', '钢化', '中空合片', '夹胶'][i],
  workCenterName: ['切割中心', '磨边中心', '钢化中心', '中空中心', '夹胶中心'][i],
  operatorName: ['张三', '李四', '王五', '赵六', '孙七'][i],
  status: ['completed', 'in_progress', 'completed', 'pending', 'completed'][i],
  startTime: fmtDatetime(addDays(new Date(), -i)),
  endTime: i !== 3 ? fmtDatetime(addDays(new Date(), -i + 1)) : null,
  quantity: 50 + i * 20,
  unit: '㎡',
}));

const PKG_SHIPPING_ORDERS = Array.from({ length: 5 }).map((_, i) => ({
  id: `pso-${i}`,
  shippingOrderNo: `SO-${String(i + 1).padStart(4, '0')}`,
  customerName: ['华发地产', '万科集团', '碧桂园', '保利地产', '龙湖地产'][i],
  status: ['pending', 'shipped', 'delivered', 'pending', 'shipped'][i],
  totalPieces: 20 + i * 10,
  totalArea: Number((15.5 + i * 3.2).toFixed(2)),
  carrier: ['顺丰', '德邦', '安能', '百世', '中通'][i],
  trackingNo: `TRK-${String(i + 1).padStart(6, '0')}`,
  plannedShipDate: fmtDate(addDays(new Date(), i)),
  actualShipDate: i < 2 ? fmtDate(addDays(new Date(), i - 1)) : null,
}));

const COST_ELEMENTS = Array.from({ length: 4 }).map((_, i) => ({
  id: `ce-${i}`,
  name: ['人工成本', '设备折旧', '能源消耗', '辅料成本'][i],
  code: `CE-${String(i + 1).padStart(4, '0')}`,
  category: ['direct', 'indirect', 'indirect', 'direct'][i],
  unitCost: Number((15 + i * 5).toFixed(2)),
  unit: '元/㎡',
  status: 'active',
}));

const COST_VERSIONS = Array.from({ length: 3 }).map((_, i) => ({
  id: `cv-${i}`,
  version: `V${i + 1}.0`,
  name: ['2026年Q1成本版本', '2026年Q2成本版本', '2026年Q3成本版本'][i],
  status: i === 0 ? 'active' : i === 1 ? 'draft' : 'frozen',
  effectiveDate: fmtDate(addDays(new Date(), -90 + i * 30)),
  createdAt: fmtDatetime(addDays(new Date(), -60 + i * 10)),
}));

const VALUATION_METHODS = Array.from({ length: 3 }).map((_, i) => ({
  id: `vm-${i}`,
  name: ['加权平均法', '先进先出法', '移动平均法'][i],
  code: ['WA', 'FIFO', 'MA'][i],
  description: ['按加权平均成本计价', '按先进先出顺序计价', '按移动平均成本计价'][i],
  isDefault: i === 0,
  status: 'active',
}));

const VALUATION_RECORDS = Array.from({ length: 6 }).map((_, i) => ({
  id: `vr-${i}`,
  itemName: ['白玻-5mm', '白玻-6mm', 'Low-E-6mm', '钢化玻璃-5mm', '夹胶玻璃', '中空玻璃'][i],
  methodName: ['加权平均法', '先进先出法', '加权平均法', '移动平均法', '加权平均法', '先进先出法'][i],
  quantity: 100 + i * 50,
  unitCost: Number((25 + i * 3).toFixed(2)),
  totalValue: Number(((100 + i * 50) * (25 + i * 3)).toFixed(2)),
  valuationDate: fmtDate(addDays(new Date(), -i)),
}));

const FULFILLMENT_ORDERS = Array.from({ length: 6 }).map((_, i) => ({
  id: `fo-${i}`,
  orderCode: `FO-${String(i + 1).padStart(4, '0')}`,
  sourceOrderCode: `SO-${String(2026000 + i)}`,
  customerName: ['华发地产', '万科集团', '碧桂园', '保利地产', '龙湖地产', '中海地产'][i],
  status: ['pending', 'picking', 'packing', 'packed', 'shipped', 'completed'][i],
  priority: i + 1,
  totalSkuCount: 3 + i,
  totalQty: 50 + i * 20,
  totalBoxCount: 2 + i,
  plannedShipDate: fmtDate(addDays(new Date(), i)),
  createdAt: fmtDatetime(addDays(new Date(), -10 + i)),
}));

const DAMAGE_CLAIMS = Array.from({ length: 5 }).map((_, i) => ({
  id: `dc-${i}`,
  claimCode: `DC-${String(i + 1).padStart(4, '0')}`,
  damageType: ['broken', 'missing', 'wrong', 'other', 'broken'][i],
  responsibleParty: ['manufacturer', 'packager', 'carrier', 'unknown', 'manufacturer'][i],
  huCode: `HU-${String(i + 1).padStart(4, '0')}`,
  damagedPieceCount: 2 + i,
  claimAmount: Number((500 + i * 300).toFixed(2)),
  settlementStatus: ['pending', 'settled', 'rejected', 'pending', 'settled'][i],
  description: `损坏描述-${i + 1}`,
  createdAt: fmtDatetime(addDays(new Date(), -15 + i * 3)),
}));

const STOCK_RESERVATIONS = Array.from({ length: 5 }).map((_, i) => ({
  id: `sr-${i}`,
  reservationType: ['sales_order', 'work_order', 'delivery_plan', 'sales_order', 'work_order'][i],
  reservationCode: `RC-${String(i + 1).padStart(4, '0')}`,
  skuId: `SKU-${String(i + 1).padStart(4, '0')}`,
  quantity: 100 + i * 50,
  remainingQuantity: 80 + i * 30,
  status: ['active', 'consumed', 'released', 'expired', 'active'][i],
  expiresAt: fmtDatetime(addDays(new Date(), 7 + i)),
  createdAt: fmtDatetime(addDays(new Date(), -5 + i)),
}));

export function handleWms(config: InternalAxiosRequestConfig<unknown>): AxiosResponse<unknown> | undefined {
  const url = getUrl(config);

  const wmsPatterns = [
    '/outbound-orders', '/outbound-fulfillment', '/inbound-orders',
    '/stock-levels', '/inventory', '/stock-snapshots', '/stock-reservations',
    '/logistics', '/shipping-orders', '/dispatch-instructions',
    '/fulfillment-orders', '/packages', '/pkg-delivery',
    '/packaging', '/finance-settlement', '/cost-rollup', '/inventory-valuation',
    '/wms/',
  ];
  if (!wmsPatterns.some(p => url.includes(p))) return undefined;

  if (isMutation(config)) return mutationSuccess(config);

  if (url.includes('/outbound') || url.includes('/dispatch')) return buildMockResponse(config, paginate(OUTBOUND_ORDERS, config.params));
  if (url.includes('/inbound') || url.includes('/fulfillment')) return buildMockResponse(config, paginate(OUTBOUND_ORDERS, config.params));
  if (url.includes('/stock') || url.includes('/inventory')) return buildMockResponse(config, paginate(INVENTORY, config.params));
  if (url.includes('/logistics') || url.includes('/shipping')) return buildMockResponse(config, paginate(LOGISTICS, config.params));
  if (url.includes('/packaging-process-executions')) return buildMockResponse(config, paginate(PACKAGING_EXECUTIONS, config.params));
  if (url.includes('/pkg-shipping-orders')) return buildMockResponse(config, paginate(PKG_SHIPPING_ORDERS, config.params));
  if (url.includes('/packag') || url.includes('/pkg')) return buildMockResponse(config, paginate(PACKAGES, config.params));
  if (url.includes('/fulfillment-orders')) return buildMockResponse(config, paginate(FULFILLMENT_ORDERS, config.params));
  if (url.includes('/damage-claims')) return buildMockResponse(config, paginate(DAMAGE_CLAIMS, config.params));
  if (url.includes('/stock-reservations')) return buildMockResponse(config, paginate(STOCK_RESERVATIONS, config.params));
  if (url.includes('/cost-rollup/cost-elements')) return buildMockResponse(config, paginate(COST_ELEMENTS, config.params));
  if (url.includes('/cost-rollup/cost-versions')) return buildMockResponse(config, paginate(COST_VERSIONS, config.params));
  if (url.includes('/cost-rollup')) return buildMockResponse(config, paginate(COST_ELEMENTS, config.params));
  if (url.includes('/valuation/methods')) return buildMockResponse(config, paginate(VALUATION_METHODS, config.params));
  if (url.includes('/valuation/records')) return buildMockResponse(config, paginate(VALUATION_RECORDS, config.params));
  if (url.includes('/valuation/latest')) return buildMockResponse(config, VALUATION_RECORDS[0]);
  if (url.includes('/valuation/calculate')) return buildMockResponse(config, { result: 12580.5, method: 'WA' });
  if (url.includes('/inventory-valuation')) return buildMockResponse(config, paginate(VALUATION_RECORDS, config.params));
  if (url.includes('/finance-settlement')) return buildMockResponse(config, paginate([], config.params));

  return buildMockResponse(config, paginate(OUTBOUND_ORDERS, config.params));
}
