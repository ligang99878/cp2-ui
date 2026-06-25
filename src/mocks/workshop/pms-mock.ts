/**
 * UI 工坊 — PMS（生产管理）Mock
 * 注意：排程相关端点已由 scheduling-mock.ts 处理，此文件补充其他 PMS 端点
 */
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { buildMockResponse, paginate, getUrl, isMutation, mutationSuccess, fmtDate, fmtDatetime, addDays } from './mock-helpers';

const WORK_CENTERS = Array.from({ length: 4 }).map((_, i) => ({
  id: `wc-${i}`,
  name: ['切割中心', '磨边中心', '钢化中心', '中空中心'][i],
  code: `WC-${String(i + 1).padStart(3, '0')}`,
  status: 'active',
  capacity: 100 + i * 50,
  utilization: Number((65 + i * 8).toFixed(1)),
}));

const EQUIPMENTS = Array.from({ length: 6 }).map((_, i) => ({
  id: `eq-${i}`,
  name: ['切割机-A1', '切割机-A2', '磨边机-B1', '钢化炉-C1', '中空线-D1', '夹胶线-E1'][i],
  code: `EQ-${String(i + 1).padStart(3, '0')}`,
  workCenterId: `wc-${Math.floor(i / 2)}`,
  status: ['running', 'idle', 'maintenance', 'running', 'running', 'idle'][i],
  lastMaintenance: fmtDate(addDays(new Date(), -30 - i * 10)),
}));

const PROJECTS = Array.from({ length: 4 }).map((_, i) => ({
  id: `proj-${i}`,
  name: `${['华发', '万科', '碧桂园', '保利'][i]}项目玻璃供应`,
  code: `PRJ-${String(i + 1).padStart(3, '0')}`,
  status: ['in_progress', 'in_progress', 'completed', 'pending'][i],
  progress: [65, 40, 100, 0][i],
  totalOrders: 5 + i * 2,
  completedOrders: [3, 2, 5 + i * 2, 0][i],
  startDate: fmtDate(addDays(new Date(), -60 + i * 15)),
  endDate: fmtDate(addDays(new Date(), 30 + i * 10)),
}));

export function handlePms(config: InternalAxiosRequestConfig<unknown>): AxiosResponse<unknown> | undefined {
  const url = getUrl(config);

  const pmsPatterns = [
    '/work-centers', '/equipments', '/production-config',
    '/pms/', '/board', '/project-progress',
    '/outsource-orders', '/outsource-bom',
  ];
  if (!pmsPatterns.some(p => url.includes(p))) return undefined;

  // 排程端点由 scheduling-mock 处理，这里不拦截
  const schedulingPatterns = ['/order-pieces', '/racks', '/production-orders', '/production-records', '/optimization/schemes'];
  if (schedulingPatterns.some(p => url.startsWith(p))) return undefined;

  if (isMutation(config)) return mutationSuccess(config);

  if (url.includes('/work-centers')) return buildMockResponse(config, paginate(WORK_CENTERS, config.params));
  if (url.includes('/equipments')) return buildMockResponse(config, paginate(EQUIPMENTS, config.params));
  if (url.includes('/project-progress') || url.includes('/board')) return buildMockResponse(config, paginate(PROJECTS, config.params));
  if (url.includes('/outsource')) return buildMockResponse(config, paginate([], config.params));

  return buildMockResponse(config, paginate(WORK_CENTERS, config.params));
}
