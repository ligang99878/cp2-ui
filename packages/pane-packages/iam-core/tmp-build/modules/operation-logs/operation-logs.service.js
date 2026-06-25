"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.OperationLogsService = void 0;
const common_1 = require("@nestjs/common");
const server_core_1 = require("@pane/server-core");
let OperationLogsService = class OperationLogsService extends server_core_1.BaseCrudService {
    constructor(prisma) {
        super(prisma);
    }
    getMeta() {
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
    transformItem(item) {
        const record = item;
        const user = record.user;
        return {
            ...record,
            userName: user?.realName ?? user?.username ?? null,
        };
    }
    /**
     * 查询操作日志（支持按 action / module / targetType / userId 筛选）
     */
    async findAll(query) {
        const additionalWhere = {};
        if (query.action)
            additionalWhere.action = query.action;
        if (query.module)
            additionalWhere.module = query.module;
        if (query.targetType)
            additionalWhere.targetType = query.targetType;
        if (query.userId)
            additionalWhere.userId = query.userId;
        return super.findAll(query, additionalWhere);
    }
    /**
     * 记录操作日志 —— 供其他 Service 调用
     */
    async record(params) {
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
};
exports.OperationLogsService = OperationLogsService;
exports.OperationLogsService = OperationLogsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [server_core_1.PrismaService])
], OperationLogsService);
//# sourceMappingURL=operation-logs.service.js.map