"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.IamModule = void 0;
const common_1 = require("@nestjs/common");
const auth_module_1 = require("./modules/auth/auth.module");
const users_module_1 = require("./modules/users/users.module");
const tenant_settings_module_1 = require("./modules/tenant-settings/tenant-settings.module");
const iam_integration_1 = require("./modules/iam-integration");
const tenants_module_1 = require("./modules/tenants/tenants.module");
const operation_logs_module_1 = require("./modules/operation-logs/operation-logs.module");
let IamModule = class IamModule {
};
exports.IamModule = IamModule;
exports.IamModule = IamModule = __decorate([
    (0, common_1.Module)({
        imports: [
            auth_module_1.AuthModule,
            users_module_1.UsersModule,
            // ── 操作日志 ──
            operation_logs_module_1.OperationLogsModule,
            // ── 租户配置域（从 MDM 迁入） ──
            tenant_settings_module_1.TenantSettingsModule,
            // ── IAM 集成（供跨域消费） ──
            iam_integration_1.IamIntegrationModule,
            // ── 租户管理（从 MDM 迁入） ──
            tenants_module_1.TenantsModule,
        ],
        exports: [
            auth_module_1.AuthModule,
            iam_integration_1.IamIntegrationModule,
            operation_logs_module_1.OperationLogsModule,
        ],
    })
], IamModule);
//# sourceMappingURL=iam.module.js.map