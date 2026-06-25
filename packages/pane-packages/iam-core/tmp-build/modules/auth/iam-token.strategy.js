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
exports.IamTokenStrategy = void 0;
const common_1 = require("@nestjs/common");
const passport_1 = require("@nestjs/passport");
const passport_custom_1 = require("passport-custom");
const jwt_1 = require("@nestjs/jwt");
const token_cache_1 = require("./token-cache");
/**
 * IAM-local passport strategy that validates JWT tokens directly
 * using the JwtService (no HTTP call needed since IAM owns the secret).
 *
 * Validation chain:
 *   1. Verify signature + expiration (jwtService.verify)
 *   2. Check active revocation via Redis (tokenCache.isJwtRevoked)
 */
let IamTokenStrategy = class IamTokenStrategy extends (0, passport_1.PassportStrategy)(passport_custom_1.Strategy, 'iam-token') {
    jwtService;
    tokenCache;
    constructor(jwtService, tokenCache) {
        super();
        this.jwtService = jwtService;
        this.tokenCache = tokenCache;
    }
    async validate(req) {
        const authHeader = req.headers.authorization;
        if (!authHeader?.startsWith('Bearer ')) {
            throw new common_1.UnauthorizedException('Missing bearer token');
        }
        const token = authHeader.substring(7);
        if (!token) {
            throw new common_1.UnauthorizedException('Empty token');
        }
        let payload;
        try {
            payload = this.jwtService.verify(token);
        }
        catch {
            throw new common_1.UnauthorizedException('Invalid or expired token');
        }
        // Active revocation check: reject JWTs issued before user-level revoke timestamp
        const userId = payload.sub;
        const iat = payload.iat;
        if (userId && iat) {
            const revoked = await this.tokenCache.isJwtRevoked(userId, iat);
            if (revoked) {
                throw new common_1.UnauthorizedException('Token has been revoked');
            }
        }
        return {
            id: payload.sub,
            username: payload.username,
            membershipId: payload.membershipId,
            tenantId: payload.tenantId,
            roles: payload.roles,
            scope: payload.scope,
            // These fields are no longer in JWT payload after RS256 migration;
            // kept for backward compatibility with old HS256 JWTs.
            menuPerms: payload.menuPerms || {},
            apiResources: payload.apiResources || [],
        };
    }
};
exports.IamTokenStrategy = IamTokenStrategy;
exports.IamTokenStrategy = IamTokenStrategy = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [jwt_1.JwtService,
        token_cache_1.TokenCache])
], IamTokenStrategy);
//# sourceMappingURL=iam-token.strategy.js.map