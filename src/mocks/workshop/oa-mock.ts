/**
 * UI 工坊 — OA 办公 Mock
 */
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { buildMockResponse, paginate, getUrl, isMutation, mutationSuccess, fmtDatetime, addDays } from './mock-helpers';

const APPLICATIONS = Array.from({ length: 6 }).map((_, i) => ({
  id: `oa-${i}`,
  applicationType: ['leave', 'expense', 'resignation', 'leave', 'expense', 'leave'][i],
  typeName: ['请假申请', '日常报销', '离职申请', '请假申请', '日常报销', '请假申请'][i],
  applicantName: ['张三', '李四', '王五', '赵六', '孙七', '周八'][i],
  status: ['approved', 'pending', 'rejected', 'draft', 'in_review', 'completed'][i],
  amount: i === 1 || i === 4 ? Number((500 + i * 200).toFixed(2)) : null,
  leaveDays: i === 0 || i === 3 || i === 5 ? [3, null, null, 1, null, 2][i] : null,
  reason: `申请原因-${i + 1}`,
  submittedAt: fmtDatetime(addDays(new Date(), -10 + i * 2)),
  createdAt: fmtDatetime(addDays(new Date(), -12 + i * 2)),
  updatedAt: fmtDatetime(addDays(new Date(), -5 + i)),
}));

const TEMPLATES = Array.from({ length: 3 }).map((_, i) => ({
  id: `tmpl-${i}`,
  name: ['请假模板', '报销模板', '离职模板'][i],
  type: ['leave', 'expense', 'resignation'][i],
  fields: ['开始日期,结束日期,天数,原因', '金额,发票,说明', '离职日期,原因'],
  status: 'active',
}));

const OA_RULES = Array.from({ length: 4 }).map((_, i) => ({
  id: `rule-${i}`,
  name: ['请假规则', '报销规则', '加班规则', '出差规则'][i],
  code: `RULE-${String(i + 1).padStart(4, '0')}`,
  type: ['leave', 'expense', 'overtime', 'travel'][i],
  description: `规则描述-${i + 1}`,
  isActive: i !== 2,
  priority: i + 1,
  createdAt: fmtDatetime(addDays(new Date(), -30 + i * 5)),
}));

const WORKFLOW_INSTANCES = Array.from({ length: 5 }).map((_, i) => ({
  id: `wi-${i}`,
  instanceNo: `WF-${String(i + 1).padStart(4, '0')}`,
  workflowName: ['请假审批', '报销审批', '采购审批', '合同审批', '加班审批'][i],
  status: ['running', 'completed', 'running', 'rejected', 'completed'][i],
  applicantName: ['张三', '李四', '王五', '赵六', '孙七'][i],
  currentStep: ['部门审批', '完成', '财务审批', '驳回', '完成'][i],
  createdAt: fmtDatetime(addDays(new Date(), -10 + i)),
  updatedAt: fmtDatetime(addDays(new Date(), -5 + i)),
}));

export function handleOa(config: InternalAxiosRequestConfig<unknown>): AxiosResponse<unknown> | undefined {
  const url = getUrl(config);

  const patterns = ['/oa/', '/applications', '/templates', '/rules', '/workflow-instances', '/oa-admin'];
  if (!patterns.some(p => url.includes(p))) return undefined;

  if (isMutation(config)) return mutationSuccess(config);

  if (url.includes('/templates')) return buildMockResponse(config, paginate(TEMPLATES, config.params));
  if (url.includes('/rules')) return buildMockResponse(config, paginate(OA_RULES, config.params));
  if (url.includes('/applications')) return buildMockResponse(config, paginate(APPLICATIONS, config.params));
  if (url.includes('/workflow-instances')) return buildMockResponse(config, paginate(WORKFLOW_INSTANCES, config.params));

  return buildMockResponse(config, paginate(APPLICATIONS, config.params));
}
