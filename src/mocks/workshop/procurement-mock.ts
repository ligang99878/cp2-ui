/**
 * UI 工坊 — 采购管理（Procurement）Mock
 */
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { buildMockResponse, paginate, getUrl, isMutation, mutationSuccess, fmtDate, fmtDatetime, addDays } from './mock-helpers';

const PURCHASE_ORDERS = Array.from({ length: 5 }).map((_, i) => ({
  id: `po-${i}`,
  tenantId: 'tenant-mock-001',
  poNo: `PO-${String(i + 1).padStart(4, '0')}`,
  supplierName: ['玻璃原片供应商A', '五金配件供应商B', '密封胶供应商C', '铝材供应商D', '包装材料供应商E'][i],
  status: ['draft', 'confirmed', 'partial_received', 'completed', 'cancelled'][i],
  totalAmount: Number((20000 + i * 8000).toFixed(2)),
  itemCount: 2 + (i % 3),
  expectedDate: fmtDate(addDays(new Date(), 5 + i * 3)),
  createdAt: fmtDatetime(addDays(new Date(), -15 + i * 3)),
  updatedAt: fmtDatetime(addDays(new Date(), -3 + i)),
}));

const RECEIVING = Array.from({ length: 4 }).map((_, i) => ({
  id: `pr-${i}`,
  receivingNo: `PR-${String(i + 1).padStart(4, '0')}`,
  poNo: `PO-${String(i + 1).padStart(4, '0')}`,
  supplierName: ['玻璃原片供应商A', '五金配件供应商B', '密封胶供应商C', '铝材供应商D'][i],
  status: ['pending', 'receiving', 'completed', 'pending'][i],
  receivedQty: i === 2 ? 100 : 0,
  totalQty: 100,
  warehouseName: '主仓库',
  receivedDate: i === 2 ? fmtDatetime(addDays(new Date(), -2)) : null,
}));

const RETURNS = Array.from({ length: 3 }).map((_, i) => ({
  id: `ret-${i}`,
  returnNo: `RT-${String(i + 1).padStart(4, '0')}`,
  poNo: `PO-${String(i + 1).padStart(4, '0')}`,
  reason: ['质量问题', '数量多余', '规格不符'][i],
  status: ['pending', 'approved', 'completed'][i],
  quantity: 10 + i * 5,
  createdAt: fmtDatetime(addDays(new Date(), -10 + i * 3)),
}));

export function handleProcurement(config: InternalAxiosRequestConfig<unknown>): AxiosResponse<unknown> | undefined {
  const url = getUrl(config);

  const patterns = [
    '/procurement/', '/purchase-orders', '/purchase-receipts',
    '/purchase-returns', '/purchase-receiving',
  ];
  if (!patterns.some(p => url.includes(p))) return undefined;

  if (isMutation(config)) return mutationSuccess(config);

  if (url.includes('/purchase-returns')) return buildMockResponse(config, paginate(RETURNS, config.params));
  if (url.includes('/purchase-receipts') || url.includes('/purchase-receiving')) return buildMockResponse(config, paginate(RECEIVING, config.params));
  if (url.includes('/purchase-orders')) return buildMockResponse(config, paginate(PURCHASE_ORDERS, config.params));

  return buildMockResponse(config, paginate(PURCHASE_ORDERS, config.params));
}
