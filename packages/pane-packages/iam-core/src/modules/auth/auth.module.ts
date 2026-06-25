import { Module, forwardRef } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import type { JwtSignOptions } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthTokenService } from './auth-token.service';
import { AuthPermissionService } from './auth-permission.service';
import { LoginThrottleService } from './login-throttle.service';
import { TokenCache } from './token-cache';
import { JwksService } from './jwks.service';
import { IamTokenStrategy } from './iam-token.strategy';
import { AuthCrud } from './auth-crud.helper';
import { UsersModule } from '../users/users.module';

@Module({
  imports: [
    forwardRef(() => UsersModule),
    PassportModule.register({ defaultStrategy: 'iam-token' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        // PEM 密钥在环境变量中以 \n 字面量存储（SAE/Docker 单行限制），运行时还原为真实换行
        const privateKey = configService.get<string>('JWT_PRIVATE_KEY')?.replace(/\\n/g, '\n');
        const publicKey = configService.get<string>('JWT_PUBLIC_KEY')?.replace(/\\n/g, '\n');
        const jwtSecret = configService.get<string>('JWT_SECRET');
        const expiresIn = configService.get<string>('JWT_EXPIRATION', '15m');
        const isProduction = process.env.NODE_ENV === 'production';

        // NestJS v11 / jsonwebtoken 9 收紧了 expiresIn 类型为 number | ms.StringValue
        // 这里用环境变量提供字符串值，runtime 由 ms() 解析（'15m' / '1h' / '7 days' 等）
        const expires = expiresIn as JwtSignOptions['expiresIn'];

        // Production: RS256 with asymmetric keys is mandatory
        if (privateKey && publicKey) {
          return {
            privateKey,
            publicKey,
            signOptions: { algorithm: 'RS256' as const, expiresIn: expires },
          };
        }

        if (isProduction) {
          throw new Error(
            'JWT_PRIVATE_KEY and JWT_PUBLIC_KEY are required in production. ' +
            'Generate an RSA key pair and configure them in environment variables.',
          );
        }

        // Development: fall back to symmetric HS256 with JWT_SECRET
        if (!jwtSecret) {
          throw new Error(
            'JWT configuration missing: provide either JWT_PRIVATE_KEY/JWT_PUBLIC_KEY (RS256) ' +
            'or JWT_SECRET (HS256 dev-only) in your .env file.',
          );
        }

        return {
          secret: jwtSecret,
          signOptions: { algorithm: 'HS256' as const, expiresIn: expires },
        };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, AuthTokenService, AuthPermissionService, LoginThrottleService, TokenCache, JwksService, IamTokenStrategy, AuthCrud],
  exports: [AuthService, AuthTokenService, AuthPermissionService, LoginThrottleService, TokenCache],
})
export class AuthModule {}

export { InternalAuthGuard } from './internal-auth.guard';
