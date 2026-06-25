import { TenantSettingsService } from './tenant-settings.service';
export declare class TenantSettingsController {
    private readonly service;
    constructor(service: TenantSettingsService);
    findAll(tenantCode: string, category?: string): Promise<unknown>;
    findOne(id: string): Promise<unknown>;
    batchUpsert(body: {
        items: Array<{
            tenantCode: string;
            category: string;
            key: string;
            value: unknown;
            description?: string;
        }>;
    }): Promise<unknown>;
    remove(id: string): Promise<{
        deleted: boolean;
    }>;
}
//# sourceMappingURL=tenant-settings.controller.d.ts.map