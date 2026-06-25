import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { JwtStrategy } from './jwt.strategy';

/**
 * Base authentication module that configures JWT + Passport.
 * Does NOT include AuthService or AuthController — those are site-specific.
 *
 * Import this module in your site's auth module or app module.
 * If you need to sign tokens (e.g., for login), export JwtModule from your
 * site's auth module so AuthService can inject JwtService.
 */
@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    (() => {
      const jwtConfig = {
        secret: process.env.JWT_SECRET!,
        signOptions: {} as Record<string, unknown>,
      };
      
      const expiration = process.env.JWT_EXPIRATION || '2h';
      (jwtConfig.signOptions as Record<string, unknown>).expiresIn = expiration;
      
      return JwtModule.register(jwtConfig as Parameters<typeof JwtModule.register>[0]);
    })(),
  ],
  providers: [JwtStrategy],
  exports: [PassportModule, JwtModule],
})
export class BaseAuthModule {}
