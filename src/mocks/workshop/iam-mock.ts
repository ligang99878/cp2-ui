/**
 * UI 工坊 — IAM（身份与权限）Mock
 */
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { buildMockResponse, paginate, getUrl, isMutation, mutationSuccess, fmtDatetime, addDays } from './mock-helpers';

const USERS = Array.from({ length: 6 }).map((_, i) => ({
  id: `user-${i}`,
  username: ['admin', 'zhangsan', 'lisi', 'wangwu', 'zhaoliu', 'sunqi'][i],
  realName: ['管理员', '张三', '李四', '王五', '赵六', '孙七'][i],
  email: `user${i}@example.com`,
  phone: `138${String(10000000 + i * 1111111).slice(0, 8)}`,
  status: i === 5 ? 'disabled' : 'active',
  roles: [{ id: `role-${i}`, name: i === 0 ? '平台管理员' : '普通用户' }],
  lastLoginAt: fmtDatetime(addDays(new Date(), -i)),
  createdAt: fmtDatetime(addDays(new Date(), -90 + i * 10)),
}));

const OPERATION_LOGS = Array.from({ length: 10 }).map((_, i) => ({
  id: `log-${i}`,
  userId: `user-${i % 6}`,
  username: USERS[i % 6]?.username,
  action: ['create', 'update', 'delete', 'login', 'export'][i % 5],
  resource: ['user', 'order', 'item', 'bom', 'tenant'][i % 5],
  resourceId: `res-${i}`,
  detail: `操作详情-${i}`,
  ipAddress: '192.168.1.100',
  createdAt: fmtDatetime(addDays(new Date(), -i)),
}));

export function handleIam(config: InternalAxiosRequestConfig<unknown>): AxiosResponse<unknown> | undefined {
  const url = getUrl(config);

  const iamPatterns = ['/users', '/iam/', '/operation-logs', '/super-admins', '/roles'];
  if (!iamPatterns.some(p => url.includes(p))) return undefined;

  // 排除 auth 端点
  if (url.startsWith('/auth')) return undefined;

  if (isMutation(config)) return mutationSuccess(config);

  if (url.includes('/operation-logs')) return buildMockResponse(config, paginate(OPERATION_LOGS, config.params));
  if (url.includes('/super-admins')) return buildMockResponse(config, paginate(USERS.slice(0, 1), config.params));
  if (url.includes('/users') || url.includes('/iam/')) return buildMockResponse(config, paginate(USERS, config.params));

  return buildMockResponse(config, paginate(USERS, config.params));
}
