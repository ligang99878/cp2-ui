import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    // 确保 PEM 格式的换行符正确（dotenv 可能保留字面量 \n）
    const publicKey = process.env.JWT_PUBLIC_KEY?.replace(/\\n/g, '\n');
    const secret = process.env.JWT_SECRET;

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      // 优先使用 RSA 公钥验证（与 IAM 非对称签名匹配），否则回退到对称密钥
      secretOrKey: publicKey || secret!,
      algorithms: publicKey ? ['RS256'] : ['HS256'],
    });
  }

  async validate(payload: {
    sub: string;
    username: string;
    tenantId?: string;
    membershipId?: string;
    roles?: string[];
    menuPerms?: Record<string, unknown>;
    apiResources?: string[];
    scope?: string;
  }) {
    return {
      id: payload.sub,
      username: payload.username,
      tenantId: payload.tenantId,
      membershipId: payload.membershipId,
      roles: payload.roles,
      menuPerms: payload.menuPerms,
      apiResources: payload.apiResources,
      scope: payload.scope,
    };
  }
}
