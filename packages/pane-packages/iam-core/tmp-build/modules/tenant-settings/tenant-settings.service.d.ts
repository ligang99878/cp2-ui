import { type Prisma } from '@prisma/client';
import { PrismaService } from '@pane/server-core';
export declare class TenantSettingsService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    private get model();
    findAll(params: {
        tenantCode: string;
        category?: string;
    }): Promise<{
        data: {
            id: string;
            updatedBy: string | null;
            createdAt: Date;
            updatedAt: Date;
            tenantCode: string;
            key: string;
            description: string | null;
            value: Prisma.JsonValue;
            category: string;
        }[];
    }>;
    findOne(id: string): Promise<{
        id: string;
        updatedBy: string | null;
        createdAt: Date;
        updatedAt: Date;
        tenantCode: string;
        key: string;
        description: string | null;
        value: Prisma.JsonValue;
        category: string;
    }>;
    upsert(data: {
        tenantCode: string;
        category: string;
        key: string;
        value: unknown;
        description?: string;
    }): Promise<{
        id: string;
        updatedBy: string | null;
        createdAt: Date;
        updatedAt: Date;
        tenantCode: string;
        key: string;
        description: string | null;
        value: Prisma.JsonValue;
        category: string;
    }>;
    batchUpsert(items: Array<{
        tenantCode: string;
        category: string;
        key: string;
        value: unknown;
        description?: string;
    }>): Promise<{
        count: number;
        data: {
            id: string;
            updatedBy: string | null;
            createdAt: Date;
            updatedAt: Date;
            tenantCode: string;
            key: string;
            description: string | null;
            value: Prisma.JsonValue;
            category: string;
        }[];
    }>;
    getValue(tenantCode: string, category: string, key: string): Promise<unknown | null>;
    remove(id: string): Promise<{
        deleted: boolean;
    }>;
}
//# sourceMappingURL=tenant-settings.service.d.ts.map