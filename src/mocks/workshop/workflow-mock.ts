/**
 * UI 工坊 — 工作流（Workflow）Mock
 */
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { buildMockResponse, paginate, getUrl, isMutation, mutationSuccess, fmtDatetime, addDays } from './mock-helpers';

const DEFINITIONS = Array.from({ length: 4 }).map((_, i) => ({
  id: `wfd-${i}`,
  name: ['请假审批', '报销审批', '采购审批', '合同审批'][i],
  code: `WF-${String(i + 1).padStart(3, '0')}`,
  status: ['active', 'active', 'draft', 'active'][i],
  version: '1.0',
  steps: [
    { name: '提交申请', type: 'start' },
    { name: '部门审批', type: 'approval' },
    { name: '财务审批', type: 'approval' },
    { name: '完成', type: 'end' },
  ],
  createdAt: fmtDatetime(addDays(new Date(), -60 + i * 10)),
}));

const TASKS = Array.from({ length: 5 }).map((_, i) => ({
  id: `task-${i}`,
  definitionName: DEFINITIONS[i % 4]?.name,
  title: `${['张三', '李四', '王五', '赵六', '孙七'][i]}的${DEFINITIONS[i % 4]?.name}`,
  status: ['pending', 'approved', 'rejected', 'pending', 'in_progress'][i],
  currentStep: ['部门审批', '完成', '财务审批', '提交申请', '部门审批'][i],
  assigneeName: '当前用户',
  createdAt: fmtDatetime(addDays(new Date(), -8 + i)),
  updatedAt: fmtDatetime(addDays(new Date(), -3 + i)),
}));

export function handleWorkflow(config: InternalAxiosRequestConfig<unknown>): AxiosResponse<unknown> | undefined {
  const url = getUrl(config);

  const patterns = ['/workflow/', '/definitions', '/my-tasks', '/histories'];
  if (!patterns.some(p => url.includes(p))) return undefined;

  // 排除其他域
  if (url.includes('/domain-contracts')) return undefined;

  if (isMutation(config)) return mutationSuccess(config);

  if (url.includes('/my-tasks') || url.includes('/tasks')) return buildMockResponse(config, paginate(TASKS, config.params));
  if (url.includes('/definitions')) return buildMockResponse(config, paginate(DEFINITIONS, config.params));
  if (url.includes('/histories')) return buildMockResponse(config, { data: [] });

  return buildMockResponse(config, paginate(DEFINITIONS, config.params));
}
