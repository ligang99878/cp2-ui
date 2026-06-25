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
exports.TenantSettingsService = void 0;
const common_1 = require("@nestjs/common");
const ulid_1 = require("ulid");
const server_core_1 = require("@pane/server-core");
let TenantSettingsService = class TenantSettingsService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    get model() { return this.prisma.tenantSetting; }
    async findAll(params) {
        const where = { tenantCode: params.tenantCode };
        if (params.category)
            where.category = params.category;
        const items = await this.model.findMany({
            where,
            orderBy: [{ category: 'asc' }, { key: 'asc' }],
        });
        return { data: items };
    }
    async findOne(id) {
        const item = await this.model.findUnique({ where: { id } });
        if (!item)
            throw new common_1.NotFoundException(`设置项 ${id} 不存在`);
        return item;
    }
    async upsert(data) {
        return this.model.upsert({
            where: {
                tenantCode_category_key: {
                    tenantCode: data.tenantCode,
                    category: data.category,
                    key: data.key,
                },
            },
            create: {
                id: (0, ulid_1.ulid)(),
                tenantCode: data.tenantCode,
                category: data.category,
                key: data.key,
                value: data.value,
                description: data.description ?? null,
            },
            update: {
                value: data.value,
                description: data.description ?? undefined,
            },
        });
    }
    async batchUpsert(items) {
        const results = [];
        for (const item of items) {
            const result = await this.upsert(item);
            results.push(result);
        }
        return { count: results.length, data: results };
    }
    async getValue(tenantCode, category, key) {
        const setting = await this.model.findUnique({
            where: { tenantCode_category_key: { tenantCode, category, key } },
            select: { value: true },
        });
        return setting?.value ?? null;
    }
    async remove(id) {
        await this.findOne(id);
        await this.model.delete({ where: { id } });
        return { deleted: true };
    }
};
exports.TenantSettingsService = TenantSettingsService;
exports.TenantSettingsService = TenantSettingsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [server_core_1.PrismaService])
], TenantSettingsService);
//# sourceMappingURL=tenant-settings.service.js.map