import { PrismaService, BaseCrudService } from '@pane/server-core';
import type { EntityMeta } from '@pane/shared';
import type { OperationLogQueryDto } from './dto/operation-log-query.dto';
export declare class OperationLogsService extends BaseCrudService {
    constructor(prisma: PrismaService);
    getMeta(): EntityMeta;
    getModel(): import("@prisma/client").Prisma.IamOperationLogDelegate<import("@prisma/client/runtime/library").DefaultArgs, import("@prisma/client").Prisma.PrismaClientOptions>;
    getInclude(): {
        user: {
            select: {
                id: boolean;
                username: boolean;
                realName: boolean;
            };
        };
    };
    transformItem(item: unknown): {
        userName: {} | null;
    };
    /**
     * 查询操作日志（支持按 action / module / targetType / userId 筛选）
     */
    findAll(query: OperationLogQueryDto): Promise<import("@pane/server-core").PaginatedResponse<unknown>>;
    /**
     * 记录操作日志 —— 供其他 Service 调用
     */
    record(params: {
        tenantId: string;
        userId: string;
        action: string;
        module: string;
        targetType: string;
        targetId?: string;
        detail?: unknown;
        ipAddress?: string;
    }): Promise<{
        id: string;
        tenantId: string;
        createdAt: Date;
        userId: string;
        detail: import("@prisma/client/runtime/library").JsonValue | null;
        action: string;
        module: string;
        targetType: string;
        targetId: string | null;
        ipAddress: string | null;
    }>;
}
//# sourceMappingURL=operation-logs.service.d.ts.map