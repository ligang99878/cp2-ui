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
exports.AuthCrud = void 0;
const common_1 = require("@nestjs/common");
const server_core_1 = require("@pane/server-core");
/**
 * 认证领域写操作封装
 *
 * 覆盖 IamRefreshToken 模型的写操作。
 * 仅此类内部允许直接 Prisma 写入（no-direct-prisma-write 规则豁免）。
 */
let AuthCrud = class AuthCrud {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    client(tx) {
        return tx ?? this.prisma;
    }
    createRefreshToken(args, tx) {
        return this.client(tx).iamRefreshToken.create(args);
    }
    /**
     * 撤销单条 Refresh Token（isRevoked=true，保留审计轨迹）
     * 替代物理删除，满足铁律 #9：禁止物理删除以保留审计轨迹。
     */
    revokeRefreshToken(args, tx) {
        return this.client(tx).iamRefreshToken.update(args);
    }
    revokeRefreshTokens(args, tx) {
        return this.client(tx).iamRefreshToken.updateMany(args);
    }
};
exports.AuthCrud = AuthCrud;
exports.AuthCrud = AuthCrud = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [server_core_1.PrismaService])
], AuthCrud);
//# sourceMappingURL=auth-crud.helper.js.map