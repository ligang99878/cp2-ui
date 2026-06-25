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
exports.BatchSaveUserMenuPermissionsDto = exports.SaveUserMenuPermissionDto = void 0;
const class_validator_1 = require("class-validator");
const class_transformer_1 = require("class-transformer");
const swagger_1 = require("@nestjs/swagger");
/**
 * 单条「用户级菜单权限」保存项 DTO（user-level menu permission save item）。
 *
 * 与 SaveRoleMenuPermissionDto 形状保持一致 —— 用户级权限记录字段与
 * 角色级 (role-level) 一致，仅绑定主体不同（成员身份 membershipId 替代 roleId）。
 */
class SaveUserMenuPermissionDto {
    systemCode;
    menuCode;
    mode;
    operations;
    dataFilters;
    columns;
}
exports.SaveUserMenuPermissionDto = SaveUserMenuPermissionDto;
__decorate([
    (0, swagger_1.ApiProperty)({ description: '系统编码', example: 'iam' }),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], SaveUserMenuPermissionDto.prototype, "systemCode", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: '菜单编码', example: 'users' }),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], SaveUserMenuPermissionDto.prototype, "menuCode", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({
        description: '菜单授权模式',
        example: 'inherit',
        enum: ['deny_all', 'grant_selected', 'inherit', 'revoke_selected', 'allow_all'],
    }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(['deny_all', 'grant_selected', 'inherit', 'revoke_selected', 'allow_all']),
    __metadata("design:type", String)
], SaveUserMenuPermissionDto.prototype, "mode", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({
        description: '操作权限 JSON（operations）: {"view":"allow","create":"deny","update":"inherit"}',
        example: { view: 'allow', create: 'deny' },
    }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsObject)(),
    __metadata("design:type", Object)
], SaveUserMenuPermissionDto.prototype, "operations", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({
        description: '数据过滤器权限 JSON（dataFilters）: {"other_users_data":"deny"}',
        example: { other_users_data: 'deny' },
    }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsObject)(),
    __metadata("design:type", Object)
], SaveUserMenuPermissionDto.prototype, "dataFilters", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({
        description: '列权限 JSON（columns）: {"phone":"deny","email":"deny"}',
        example: { name: 'allow', phone: 'deny' },
    }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsObject)(),
    __metadata("design:type", Object)
], SaveUserMenuPermissionDto.prototype, "columns", void 0);
/**
 * 批量保存用户菜单权限请求 DTO（batch save user menu permissions）。
 */
class BatchSaveUserMenuPermissionsDto {
    tenantId;
    permissions;
}
exports.BatchSaveUserMenuPermissionsDto = BatchSaveUserMenuPermissionsDto;
__decorate([
    (0, swagger_1.ApiProperty)({ description: '租户 ID（tenantId）' }),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], BatchSaveUserMenuPermissionsDto.prototype, "tenantId", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: [SaveUserMenuPermissionDto] }),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => SaveUserMenuPermissionDto),
    __metadata("design:type", Array)
], BatchSaveUserMenuPermissionsDto.prototype, "permissions", void 0);
//# sourceMappingURL=save-user-menu-permission.dto.js.map