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
exports.IamUsersCrud = void 0;
const common_1 = require("@nestjs/common");
const server_core_1 = require("@pane/server-core");
/**
 * IAM 用户领域写操作封装
 *
 * 覆盖 IamUser / IamTenantMembership / IamUserMenuPermission 模型的写操作。
 * 仅此类内部允许直接 Prisma 写入（no-direct-prisma-write 规则豁免）。
 *
 * 共享于 users.service.ts / super-admins.service.ts / iam-integration.service.ts。
 */
let IamUsersCrud = class IamUsersCrud {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    client(tx) {
        return tx ?? this.prisma;
    }
    // ── IamUser ──────────────────────────────────────────────
    createUser(args, tx) {
        return this.client(tx).iamUser.create(args);
    }
    updateUser(args, tx) {
        return this.client(tx).iamUser.update(args);
    }
    // ── IamTenantMembership ─────────────────────────────────
    createMembership(args, tx) {
        return this.client(tx).iamTenantMembership.create(args);
    }
    updateMembership(args, tx) {
        return this.client(tx).iamTenantMembership.update(args);
    }
    // ── IamUserMenuPermission ────────────────────────────────
    createMenuPermission(args, tx) {
        return this.client(tx).iamUserMenuPermission.create(args);
    }
    updateMenuPermission(args, tx) {
        return this.client(tx).iamUserMenuPermission.update(args);
    }
};
exports.IamUsersCrud = IamUsersCrud;
exports.IamUsersCrud = IamUsersCrud = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [server_core_1.PrismaService])
], IamUsersCrud);
//# sourceMappingURL=iam-users-crud.helper.js.map