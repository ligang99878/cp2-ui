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
exports.CreatePlatformPartnerDto = void 0;
const class_validator_1 = require("class-validator");
const swagger_1 = require("@nestjs/swagger");
/**
 * 创建合作伙伴 DTO（User-First 模型）
 *
 * 字段语义参考 CreateTenantDto：以 adminPhone 为 User 主键，
 * 创建 PlatformPartner 时自动 findOrCreate IamUser 并绑定为 partner_admin。
 */
class CreatePlatformPartnerDto {
    /** 合作伙伴名称 */
    name;
    /** 合作伙伴编码（可选，不填则自动生成 PTN 前缀编码） */
    code;
    /** 所属行业 ID（可选） */
    industryId;
    /** 联系人姓名（可选） */
    contactName;
    /** 联系人邮箱（可选） */
    contactEmail;
    /** 管理员手机号（同时作为联系人电话与登录手机号） */
    adminPhone;
    /** 管理员真实姓名 */
    adminRealName;
    /** 管理员登录密码（必填，最少 8 位，需包含字母与数字） */
    adminPassword;
    /** 可选用户名，默认用手机号 */
    adminUsername;
}
exports.CreatePlatformPartnerDto = CreatePlatformPartnerDto;
__decorate([
    (0, swagger_1.ApiProperty)({ description: '合作伙伴名称' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(100),
    __metadata("design:type", String)
], CreatePlatformPartnerDto.prototype, "name", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: '合作伙伴编码（可选）', required: false }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(60),
    __metadata("design:type", String)
], CreatePlatformPartnerDto.prototype, "code", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: '所属行业 ID', required: false }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreatePlatformPartnerDto.prototype, "industryId", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: '联系人姓名', required: false }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(60),
    __metadata("design:type", String)
], CreatePlatformPartnerDto.prototype, "contactName", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: '联系人邮箱', required: false }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEmail)({}, { message: '邮箱格式不正确' }),
    (0, class_validator_1.MaxLength)(100),
    __metadata("design:type", String)
], CreatePlatformPartnerDto.prototype, "contactEmail", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: '管理员手机号' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(/^1[3-9]\d{9}$/, { message: '手机号格式不正确' }),
    __metadata("design:type", String)
], CreatePlatformPartnerDto.prototype, "adminPhone", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: '管理员真实姓名' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    (0, class_validator_1.MaxLength)(60),
    __metadata("design:type", String)
], CreatePlatformPartnerDto.prototype, "adminRealName", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: '管理员登录密码（最少 8 位，需包含字母与数字）' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)({ message: '管理员密码不能为空' }),
    (0, class_validator_1.MinLength)(8, { message: '密码至少 8 位' }),
    (0, class_validator_1.MaxLength)(100),
    (0, class_validator_1.Matches)(/^(?=.*[A-Za-z])(?=.*\d).+$/, { message: '密码需同时包含字母与数字' }),
    __metadata("design:type", String)
], CreatePlatformPartnerDto.prototype, "adminPassword", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: '管理员登录用户名（可选）', required: false }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreatePlatformPartnerDto.prototype, "adminUsername", void 0);
//# sourceMappingURL=create-platform-partner.dto.js.map