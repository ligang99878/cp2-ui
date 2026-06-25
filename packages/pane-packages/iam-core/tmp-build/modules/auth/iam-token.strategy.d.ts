import { Strategy } from 'passport-custom';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { TokenCache } from './token-cache';
declare const IamTokenStrategy_base: new () => Strategy & {
    validate(...args: any[]): unknown;
};
/**
 * IAM-local passport strategy that validates JWT tokens directly
 * using the JwtService (no HTTP call needed since IAM owns the secret).
 *
 * Validation chain:
 *   1. Verify signature + expiration (jwtService.verify)
 *   2. Check active revocation via Redis (tokenCache.isJwtRevoked)
 */
export declare class IamTokenStrategy extends IamTokenStrategy_base {
    private readonly jwtService;
    private readonly tokenCache;
    constructor(jwtService: JwtService, tokenCache: TokenCache);
    validate(req: Request): Promise<{
        id: unknown;
        username: unknown;
        membershipId: unknown;
        tenantId: unknown;
        roles: unknown;
        scope: unknown;
        menuPerms: {};
        apiResources: {};
    }>;
}
export {};
//# sourceMappingURL=iam-token.strategy.d.ts.map