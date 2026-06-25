"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.TenantsModule = void 0;
const common_1 = require("@nestjs/common");
const tenants_controller_1 = require("./tenants.controller");
const tenants_service_1 = require("./tenants.service");
const tenants_crud_helper_1 = require("./tenants-crud.helper");
/**
 * IAM TenantsModule（位于 @pane/iam-core）
 *
 * TenantsService 通过 @Inject 消费两个跨域 contract token：
 *   - MDM_TENANT_SEEDER（由 @pane-mdg/server 内 TenantSeedingModule 提供）
 *   - BILLING_PROVIDER  （由 @pane-mdg/server 内 BillingModule 提供）
 *
 * 由于 iam-core 不得依赖任何业务域代码（domains/ 下其他模块），不再 import 这些模块。
 * 提供方需通过 @Global() 装饰器或在 AppModule 顶层 imports 后再依赖此处即可，
 * 当前 apps/server/app.module.ts 已显式 imports BillingModule / TenantSeedingModule，
 * 并对二者标注 @Global() 暴露其 exports（详见 apps/server 对应 module）。
 */
let TenantsModule = class TenantsModule {
};
exports.TenantsModule = TenantsModule;
exports.TenantsModule = TenantsModule = __decorate([
    (0, common_1.Module)({
        controllers: [tenants_controller_1.TenantsController],
        providers: [tenants_service_1.TenantsService, tenants_crud_helper_1.TenantsCrud],
        exports: [tenants_service_1.TenantsService],
    })
], TenantsModule);
//# sourceMappingURL=tenants.module.js.map