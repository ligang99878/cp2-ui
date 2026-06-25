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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.TenantSettingsController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const server_core_1 = require("@pane/server-core");
const tenant_settings_service_1 = require("./tenant-settings.service");
const constants_1 = require("../../shared/constants");
let TenantSettingsController = class TenantSettingsController {
    service;
    constructor(service) {
        this.service = service;
    }
    findAll(tenantCode, category) {
        return this.service.findAll({ tenantCode, category });
    }
    findOne(id) {
        return this.service.findOne(id);
    }
    batchUpsert(body) {
        return this.service.batchUpsert(body.items);
    }
    remove(id) {
        return this.service.remove(id);
    }
};
exports.TenantSettingsController = TenantSettingsController;
__decorate([
    (0, common_1.Get)(),
    (0, swagger_1.ApiOperation)({ summary: '查询租户设置列表（按 category 过滤）' }),
    (0, server_core_1.Permissions)(constants_1.PERMISSIONS.TENANT_SETTING_READ),
    __param(0, (0, common_1.Query)('tenantCode')),
    __param(1, (0, common_1.Query)('category')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], TenantSettingsController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)(':id'),
    (0, swagger_1.ApiOperation)({ summary: '查询单个设置项' }),
    (0, server_core_1.Permissions)(constants_1.PERMISSIONS.TENANT_SETTING_READ),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], TenantSettingsController.prototype, "findOne", null);
__decorate([
    (0, common_1.Put)('batch'),
    (0, swagger_1.ApiOperation)({ summary: '批量创建/更新设置项' }),
    (0, server_core_1.Permissions)(constants_1.PERMISSIONS.TENANT_SETTING_UPDATE),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], TenantSettingsController.prototype, "batchUpsert", null);
__decorate([
    (0, common_1.HttpCode)(204),
    (0, common_1.Delete)(':id'),
    (0, swagger_1.ApiOperation)({ summary: '删除设置项' }),
    (0, server_core_1.Permissions)(constants_1.PERMISSIONS.TENANT_SETTING_UPDATE),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], TenantSettingsController.prototype, "remove", null);
exports.TenantSettingsController = TenantSettingsController = __decorate([
    (0, swagger_1.ApiTags)('租户设置'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, server_core_1.SkipTenantGuard)(),
    (0, common_1.Controller)('tenant-settings'),
    __metadata("design:paramtypes", [tenant_settings_service_1.TenantSettingsService])
], TenantSettingsController);
//# sourceMappingURL=tenant-settings.controller.js.map