"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.InternalAuthGuard = exports.AuthModule = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const jwt_1 = require("@nestjs/jwt");
const passport_1 = require("@nestjs/passport");
const auth_controller_1 = require("./auth.controller");
const auth_service_1 = require("./auth.service");
const auth_token_service_1 = require("./auth-token.service");
const auth_permission_service_1 = require("./auth-permission.service");
const login_throttle_service_1 = require("./login-throttle.service");
const token_cache_1 = require("./token-cache");
const jwks_service_1 = require("./jwks.service");
const iam_token_strategy_1 = require("./iam-token.strategy");
const auth_crud_helper_1 = require("./auth-crud.helper");
const users_module_1 = require("../users/users.module");
let AuthModule = class AuthModule {
};
exports.AuthModule = AuthModule;
exports.AuthModule = AuthModule = __decorate([
    (0, common_1.Module)({
        imports: [
            (0, common_1.forwardRef)(() => users_module_1.UsersModule),
            passport_1.PassportModule.register({ defaultStrategy: 'iam-token' }),
            jwt_1.JwtModule.registerAsync({
                imports: [config_1.ConfigModule],
                inject: [config_1.ConfigService],
                useFactory: (configService) => {
                    // PEM 密钥在环境变量中以 \n 字面量存储（SAE/Docker 单行限制），运行时还原为真实换行
                    const privateKey = configService.get('JWT_PRIVATE_KEY')?.replace(/\\n/g, '\n');
                    const publicKey = configService.get('JWT_PUBLIC_KEY')?.replace(/\\n/g, '\n');
                    const jwtSecret = configService.get('JWT_SECRET');
                    const expiresIn = configService.get('JWT_EXPIRATION', '15m');
                    const isProduction = process.env.NODE_ENV === 'production';
                    // NestJS v11 / jsonwebtoken 9 收紧了 expiresIn 类型为 number | ms.StringValue
                    // 这里用环境变量提供字符串值，runtime 由 ms() 解析（'15m' / '1h' / '7 days' 等）
                    const expires = expiresIn;
                    // Production: RS256 with asymmetric keys is mandatory
                    if (privateKey && publicKey) {
                        return {
                            privateKey,
                            publicKey,
                            signOptions: { algorithm: 'RS256', expiresIn: expires },
                        };
                    }
                    if (isProduction) {
                        throw new Error('JWT_PRIVATE_KEY and JWT_PUBLIC_KEY are required in production. ' +
                            'Generate an RSA key pair and configure them in environment variables.');
                    }
                    // Development: fall back to symmetric HS256 with JWT_SECRET
                    if (!jwtSecret) {
                        throw new Error('JWT configuration missing: provide either JWT_PRIVATE_KEY/JWT_PUBLIC_KEY (RS256) ' +
                            'or JWT_SECRET (HS256 dev-only) in your .env file.');
                    }
                    return {
                        secret: jwtSecret,
                        signOptions: { algorithm: 'HS256', expiresIn: expires },
                    };
                },
            }),
        ],
        controllers: [auth_controller_1.AuthController],
        providers: [auth_service_1.AuthService, auth_token_service_1.AuthTokenService, auth_permission_service_1.AuthPermissionService, login_throttle_service_1.LoginThrottleService, token_cache_1.TokenCache, jwks_service_1.JwksService, iam_token_strategy_1.IamTokenStrategy, auth_crud_helper_1.AuthCrud],
        exports: [auth_service_1.AuthService, auth_token_service_1.AuthTokenService, auth_permission_service_1.AuthPermissionService, login_throttle_service_1.LoginThrottleService, token_cache_1.TokenCache],
    })
], AuthModule);
var internal_auth_guard_1 = require("./internal-auth.guard");
Object.defineProperty(exports, "InternalAuthGuard", { enumerable: true, get: function () { return internal_auth_guard_1.InternalAuthGuard; } });
//# sourceMappingURL=auth.module.js.map