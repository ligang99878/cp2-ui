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
exports.CreateTenantMemberDto = void 0;
const class_validator_1 = require("class-validator");
const swagger_1 = require("@nestjs/swagger");
/**
 * 新建租户成员 DTO（Data Transfer Object，数据传输对象）
 *
 * 租户管理员通过此 DTO 同时创建用户账号并关联当前租户。
 * 对应接口：POST /mdm/tenant-memberships
 */
class CreateTenantMemberDto {
    username;
    password;
    phone;
    realName;
    email;
    roleIds;
}
exports.CreateTenantMemberDto = CreateTenantMemberDto;
__decorate([
    (0, swagger_1.ApiProperty)({ description: '用户名，3-60字符，仅字母/数字/下划线/连字符', example: 'zhang_san' }),
    (0, class_validator_1.IsNotEmpty)({ message: '用户名不能为空' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(3, { message: '用户名至少3个字符' }),
    (0, class_validator_1.MaxLength)(60, { message: '用户名最多60个字符' }),
    (0, class_validator_1.Matches)(/^[a-zA-Z0-9_-]+$/, { message: '用户名仅允许字母、数字、下划线、连字符' }),
    __metadata("design:type", String)
], CreateTenantMemberDto.prototype, "username", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: '密码，6-100字符', example: 'Abc@123456' }),
    (0, class_validator_1.IsNotEmpty)({ message: '密码不能为空' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(6, { message: '密码至少6个字符' }),
    (0, class_validator_1.MaxLength)(100, { message: '密码最多100个字符' }),
    __metadata("design:type", String)
], CreateTenantMemberDto.prototype, "password", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: '中国手机号', example: '13812345678' }),
    (0, class_validator_1.IsNotEmpty)({ message: '手机号不能为空' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(/^1[3-9]\d{9}$/, { message: '手机号格式不正确' }),
    __metadata("design:type", String)
], CreateTenantMemberDto.prototype, "phone", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ description: '真实姓名，最多60字符', example: '张三' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(60, { message: '真实姓名最多60个字符' }),
    __metadata("design:type", String)
], CreateTenantMemberDto.prototype, "realName", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ description: '邮箱', example: 'zhang@example.com' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEmail)({}, { message: '邮箱格式不正确' }),
    __metadata("design:type", String)
], CreateTenantMemberDto.prototype, "email", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ description: '角色ID数组（预留，当前版本暂不生效）', type: [String] }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)({ message: 'roleIds 必须是数组' }),
    (0, class_validator_1.IsString)({ each: true, message: '每个角色ID必须是字符串' }),
    __metadata("design:type", Array)
], CreateTenantMemberDto.prototype, "roleIds", void 0);
//# sourceMappingURL=create-tenant-member.dto.js.map