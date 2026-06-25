import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-custom';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { TokenCache } from './token-cache';

/**
 * IAM-local passport strategy that validates JWT tokens directly
 * using the JwtService (no HTTP call needed since IAM owns the secret).
 *
 * Validation chain:
 *   1. Verify signature + expiration (jwtService.verify)
 *   2. Check active revocation via Redis (tokenCache.isJwtRevoked)
 */
@Injectable()
export class IamTokenStrategy extends PassportStrategy(Strategy, 'iam-token') {
  constructor(
    private readonly jwtService: JwtService,
    private readonly tokenCache: TokenCache,
  ) {
    super();
  }

  async validate(req: Request) {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing bearer token');
    }

    const token = authHeader.substring(7);
    if (!token) {
      throw new UnauthorizedException('Empty token');
    }

    let payload: Record<string, unknown>;
    try {
      payload = this.jwtService.verify(token);
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }

    // Active revocation check: reject JWTs issued before user-level revoke timestamp
    const userId = payload.sub as string;
    const iat = payload.iat as number | undefined;
    if (userId && iat) {
      const revoked = await this.tokenCache.isJwtRevoked(userId, iat);
      if (revoked) {
        throw new UnauthorizedException('Token has been revoked');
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
}
