"use strict";
Object.defineProperty(exports, "__esModule", {
    value: true
});
Object.defineProperty(exports, "IamIntegrationModule", {
    enumerable: true,
    get: function() {
        return IamIntegrationModule;
    }
});
const _common = require("@nestjs/common");
const _contracts = require("../../contracts");
const _iamintegrationservice = require("./iam-integration.service");
const _tenantmembershipscontroller = require("./tenant-memberships.controller");
function _ts_decorate(decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for(var i = decorators.length - 1; i >= 0; i--)if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
}
let IamIntegrationModule = class IamIntegrationModule {
};
IamIntegrationModule = _ts_decorate([
    (0, _common.Module)({
        imports: [],
        controllers: [
            _tenantmembershipscontroller.TenantMembershipsController
        ],
        providers: [
            _iamintegrationservice.IamIntegrationService,
            {
                provide: _contracts.IAM_INTEGRATION_PROVIDER,
                useExisting: _iamintegrationservice.IamIntegrationService
            }
        ],
        exports: [
            _contracts.IAM_INTEGRATION_PROVIDER
        ]
    })
], IamIntegrationModule);


//# sourceMappingURL=iam-integration.module.js.map