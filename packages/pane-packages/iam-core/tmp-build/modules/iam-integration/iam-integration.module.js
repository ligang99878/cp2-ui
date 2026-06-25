"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.IamIntegrationModule = void 0;
const common_1 = require("@nestjs/common");
const contracts_1 = require("../../contracts");
const iam_integration_service_1 = require("./iam-integration.service");
const tenant_memberships_controller_1 = require("./tenant-memberships.controller");
let IamIntegrationModule = class IamIntegrationModule {
};
exports.IamIntegrationModule = IamIntegrationModule;
exports.IamIntegrationModule = IamIntegrationModule = __decorate([
    (0, common_1.Module)({
        imports: [],
        controllers: [tenant_memberships_controller_1.TenantMembershipsController],
        providers: [
            iam_integration_service_1.IamIntegrationService,
            {
                provide: contracts_1.IAM_INTEGRATION_PROVIDER,
                useExisting: iam_integration_service_1.IamIntegrationService,
            },
        ],
        exports: [contracts_1.IAM_INTEGRATION_PROVIDER],
    })
], IamIntegrationModule);
//# sourceMappingURL=iam-integration.module.js.map