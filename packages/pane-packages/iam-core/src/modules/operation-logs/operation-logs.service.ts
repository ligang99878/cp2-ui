import { Injectable } from '@nestjs/common';
import { PrismaService, BaseCrudService } from '@pane/server-core';
import type { EntityMeta } from '@pane/shared';
import type { OperationLogQueryDto } from './dto/operation-log-query.dto';

@Injectable()
export class OperationLogsService extends BaseCrudService {

  constructor(prisma: PrismaService) {
    super(prisma);
  }

  getMeta(): EntityMeta {
    return {
      name: 'operationLog',
      namePlural: 'operationLogs',
      label: '操作日志',
      labelPlural: '操作日志',
      apiEndpoint: '/operation-logs',
      queryKey: 'operationLogs',
      prismaModel: 'iamOperationLog',
      permissions: {
        create: '',
        read: 'operation-log:read',
        update: '',
        delete: '',
      },
      defaultSort: { field: 'createdAt', order: 'desc' },
      defaultPageSize: 20,
      searchPlaceholder: '搜索操作日志...',
      features: { detail: true, create: false, edit: false, delete: false, batchDelete: false },
      fields: [
        { name: 'action', type: 'string', label: '操作类型', list: { show: true, sortable: true, filterable: true, filterType: 'text' }, detail: { show: true }, search: { searchable: true, filterStrategy: 'equals' } },
        { name: 'module', type: 'string', label: '模块', list: { show: true, sortable: true, filterable: true, filterType: 'text' }, detail: { show: true }, search: { searchable: true, filterStrategy: 'equals' } },
        { name: 'targetType', type: 'string', label: '目标类型', list: { show: true, sortable: true, filterable: true, filterType: 'text' }, detail: { show: true }, search: { filterStrategy: 'equals' } },
        { name: 'targetId', type: 'string', label: '目标 ID', list: { show: true }, detail: { show: true } },
        { name: 'userId', type: 'string', label: '操作人', list: { show: true, filterable: true, filterType: 'text' }, detail: { show: true }, search: { filterStrategy: 'equals' } },
        { name: 'ipAddress', type: 'string', label: 'IP 地址', list: { show: true }, detail: { show: true } },
        { name: 'createdAt', type: 'date', label: '操作时间', list: { show: true, sortable: true }, detail: { show: true } },
      ],
    };
  }

  getModel() {
    return this.prisma.iamOperationLog;
  }

  getInclude() {
    return { user: { select: { id: true, username: true, realName: true } } };
  }

  transformItem(item: unknown) {
    const record = item as Record<string, unknown>;
    const user = record.user as Record<string, unknown> | null;
    return {
      ...record,
      userName: user?.realName ?? user?.username ?? null,
    };
  }

  /**
   * 查询操作日志（支持按 action / module / targetType / userId 筛选）
   */
  override async findAll(query: OperationLogQueryDto) {
    const additionalWhere: Record<string, unknown> = {};
    if (query.action) additionalWhere.action = query.action;
    if (query.module) additionalWhere.module = query.module;
    if (query.targetType) additionalWhere.targetType = query.targetType;
    if (query.userId) additionalWhere.userId = query.userId;
    return super.findAll(query, additionalWhere);
  }

  /**
   * 记录操作日志 —— 供其他 Service 调用
   */
  async record(params: {
    tenantId: string;
    userId: string;
    action: string;
    module: string;
    targetType: string;
    targetId?: string;
    detail?: unknown;
    ipAddress?: string;
  }) {
    return this.prisma.iamOperationLog.create({
      data: {
        tenantId: params.tenantId,
        userId: params.userId,
        action: params.action,
        module: params.module,
        targetType: params.targetType,
        targetId: params.targetId ?? null,
        detail: params.detail ?? undefined,
        ipAddress: params.ipAddress ?? null,
      },
    });
  }
}
