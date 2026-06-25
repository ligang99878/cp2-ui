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
exports.CreateSuperAdminDto = void 0;
const class_validator_1 = require("class-validator");
const shared_1 = require("../../../shared");
class CreateSuperAdminDto {
    username;
    password;
    realName;
    phone;
    email;
    scope;
    /**
     * 目标租户 ID
     * 当 scope 不是 platform 时必填（tenant/partner 超管必须归属某个租户）。
     * platform 超管为系统预置，不允许通过 API 创建，因此此字段不要求填写。
     */
    tenantId;
}
exports.CreateSuperAdminDto = CreateSuperAdminDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(1),
    __metadata("design:type", String)
], CreateSuperAdminDto.prototype, "username", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(6),
    __metadata("design:type", String)
], CreateSuperAdminDto.prototype, "password", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreateSuperAdminDto.prototype, "realName", void 0);
__decorate([
    (0, class_validator_1.IsNotEmpty)({ message: '手机号不能为空' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(/^1[3-9]\d{9}$/, { message: '手机号格式不正确' }),
    __metadata("design:type", String)
], CreateSuperAdminDto.prototype, "phone", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreateSuperAdminDto.prototype, "email", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsIn)([shared_1.ROLE_SCOPES.PLATFORM, shared_1.ROLE_SCOPES.TENANT, shared_1.ROLE_SCOPES.PARTNER], {
        message: 'scope 必须为 platform、tenant 或 partner',
    }),
    __metadata("design:type", String)
], CreateSuperAdminDto.prototype, "scope", void 0);
__decorate([
    (0, class_validator_1.ValidateIf)((o) => o.scope !== shared_1.ROLE_SCOPES.PLATFORM),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)({ message: '非平台身份必须提供 tenantId' }),
    __metadata("design:type", String)
], CreateSuperAdminDto.prototype, "tenantId", void 0);
//# sourceMappingURL=create-super-admin.dto.js.map