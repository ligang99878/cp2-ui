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
exports.UserMenuPermissionsCrud = void 0;
const common_1 = require("@nestjs/common");
const server_core_1 = require("@pane/server-core");
/**
 * IAM 域用户菜单权限（IamUserMenuPermission）写操作的 CRUD 辅助类。
 *
 * 设计目的：
 * - 集中封装用户菜单权限相关的 Prisma 写操作
 * - 类名包含 "Crud"，使 @mdm/no-direct-prisma-write 规则识别本类为合法的写入承载点
 * - 由 UserMenuPermissionsService 通过 DI 调用
 *
 * 注意：本类只负责"写"的封装，不承担业务校验 / 事务编排，业务逻辑仍归属调用方 Service。
 */
let UserMenuPermissionsCrud = class UserMenuPermissionsCrud {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    /**
     * 通用客户端选择器：传入事务句柄则使用事务，否则使用 PrismaService。
     */
    client(tx) {
        return tx ?? this.prisma;
    }
    // ────────────────────────────── IamUserMenuPermission ────────────────
    /** 批量删除用户菜单权限记录。 */
    deleteManyIamUserMenuPermissions(args, tx) {
        return this.client(tx).iamUserMenuPermission.deleteMany(args);
    }
    /** 批量创建用户菜单权限记录。 */
    createManyIamUserMenuPermissions(args, tx) {
        return this.client(tx).iamUserMenuPermission.createMany(args);
    }
};
exports.UserMenuPermissionsCrud = UserMenuPermissionsCrud;
exports.UserMenuPermissionsCrud = UserMenuPermissionsCrud = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [server_core_1.PrismaService])
], UserMenuPermissionsCrud);
//# sourceMappingURL=user-menu-permissions-crud.helper.js.map