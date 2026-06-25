/**
 * UI 工坊 — QM（质量管理）Mock
 */
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { buildMockResponse, paginate, getUrl, getMethod, isMutation, mutationSuccess, fmtDatetime, addDays } from './mock-helpers';

const STANDARDS = Array.from({ length: 5 }).map((_, i) => ({
  id: `is-${i}`,
  tenantId: 'tenant-mock-001',
  name: `检验标准-${i + 1}`,
  code: `IS-${String(i + 1).padStart(4, '0')}`,
  category: ['来料检验', '过程检验', '成品检验', '出货检验'][i % 4],
  status: ['active', 'draft', 'active', 'discontinued'][i % 4],
  description: `标准描述-${i + 1}`,
  version: '1.0',
  inspectionItems: [
    { name: '外观检查', method: '目视', standard: '无明显缺陷', sampling: '全检' },
    { name: '尺寸测量', method: '卡尺', standard: '±0.5mm', sampling: '抽检AQL=1.0' },
  ],
  createdAt: fmtDatetime(addDays(new Date(), -30 + i)),
  updatedAt: fmtDatetime(addDays(new Date(), -5 + i)),
}));

const ORDERS = Array.from({ length: 5 }).map((_, i) => ({
  id: `io-${i}`,
  tenantId: 'tenant-mock-001',
  orderNo: `IO-${String(i + 1).padStart(4, '0')}`,
  standardId: `is-${i % 5}`,
  standardName: STANDARDS[i % 5]?.name,
  status: ['pending', 'in_progress', 'completed', 'pending', 'completed'][i],
  materialName: ['白玻-5mm', 'Low-E-6mm', '钢化玻璃-8mm', '夹胶玻璃', '中空玻璃'][i],
  batchNo: `B-${String(i + 1).padStart(3, '0')}`,
  quantity: 100 + i * 50,
  inspectorName: ['张工', '李工', '王工', '赵工', '刘工'][i],
  plannedDate: fmtDatetime(addDays(new Date(), i - 2)),
  createdAt: fmtDatetime(addDays(new Date(), -10 + i)),
  updatedAt: fmtDatetime(addDays(new Date(), -2 + i)),
}));

const RESULTS = Array.from({ length: 8 }).map((_, i) => ({
  id: `ir-${i}`,
  orderId: `io-${i % 5}`,
  itemId: `item-${i}`,
  itemName: `检测项-${i + 1}`,
  result: ['pass', 'pass', 'fail', 'pass', 'pass', 'fail', 'pass', 'pass'][i],
  measuredValue: `${(10 + i * 0.3).toFixed(1)}mm`,
  standardValue: '10.0±0.5mm',
  inspectorName: '张工',
  inspectedAt: fmtDatetime(addDays(new Date(), -i)),
}));

const NON_CONFORMANCES = Array.from({ length: 3 }).map((_, i) => ({
  id: `nc-${i}`,
  tenantId: 'tenant-mock-001',
  ncNo: `NC-${String(i + 1).padStart(4, '0')}`,
  source: ['来料检验', '过程检验', '成品检验'][i],
  severity: ['minor', 'major', 'critical'][i],
  status: ['open', 'in_progress', 'closed'][i],
  description: `不合格描述-${i + 1}`,
  materialName: ['白玻-5mm', 'Low-E-6mm', '钢化玻璃-8mm'][i],
  quantity: 10 + i * 5,
  disposition: ['', '返工', '报废'][i],
  createdAt: fmtDatetime(addDays(new Date(), -15 + i * 3)),
  updatedAt: fmtDatetime(addDays(new Date(), -5 + i)),
}));

export function handleQm(config: InternalAxiosRequestConfig<unknown>): AxiosResponse<unknown> | undefined {
  const url = getUrl(config);
  if (!url.startsWith('/qm/')) return undefined;

  if (isMutation(config)) return mutationSuccess(config);

  if (url.includes('/inspection-standards')) return buildMockResponse(config, paginate(STANDARDS, config.params));
  if (url.includes('/inspection-orders')) return buildMockResponse(config, paginate(ORDERS, config.params));
  if (url.includes('/inspection-results')) return buildMockResponse(config, { data: RESULTS, total: RESULTS.length });
  if (url.includes('/non-conformances')) return buildMockResponse(config, paginate(NON_CONFORMANCES, config.params));

  return undefined;
}
