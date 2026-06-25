import { Logger, type Type } from '@nestjs/common';
import type { INestApplication, WebSocketAdapter } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import helmet from 'helmet';
import { DevCompactLogger } from './logger/dev-compact.logger';
import { TransformInterceptor } from './interceptors/transform.interceptor';
import { DecimalInterceptor } from './prisma/prisma.service';
import { HttpExceptionFilter } from './filters/http-exception.filter';
import { SmartValidationPipe } from './pipes/smart-validation.pipe';

export interface BootstrapOptions {
  title: string;
  description: string;
  version?: string;
  defaultPort?: number;
  /** Global route prefix for all controllers (e.g. 'iam', 'mdg'). */
  globalPrefix?: string;
  /** WebSocket adapter factory (receives the app instance so the adapter can bind to the HTTP server). */
  wsAdapter?: (app: INestApplication) => WebSocketAdapter;
  /** Required environment variables. Application will fail to start if any are missing. */
  requiredEnv?: string[];
}

/**
 * Validates that required environment variables are present before the
 * application starts. Fails fast with a clear error message listing all
 * missing variables so operators can fix their configuration in one pass.
 *
 * Ref: BACKEND_CONSTITUTION.md §4.3 — Environment variable validation
 */
export function validateRequiredEnv(requiredVars?: string[]): void {
  const vars = requiredVars || [];
  if (vars.length === 0) return;

  const missing = vars.filter((name) => !process.env[name]?.trim());

  if (missing.length > 0) {
    const lines = missing.map((v) => `  - ${v}`);
    const message = [
      '',
      '╔══════════════════════════════════════════════════════════╗',
      '║  FATAL: Required environment variables are not set      ║',
      '╚══════════════════════════════════════════════════════════╝',
      '',
      ...lines,
      '',
      'Copy .env.example to .env and fill in the values.',
      '',
    ].join('\n');
    throw new Error(message);
  }
}

/**
 * Shared NestJS application bootstrap.
 * Sets up CORS (multi-origin from CORS_ORIGINS env), validation pipes,
 * global interceptors/filters, and Swagger docs.
 */
export async function bootstrapApp(
  appModule: Type<unknown>,
  options: BootstrapOptions,
): Promise<INestApplication> {
  // Validate required environment variables before anything else
  validateRequiredEnv(options.requiredEnv);

  // 开发模式精简日志：NEST_DEV_LOGGER=compact 时过滤 RoutesResolver/RouterExplorer 噪音
  const compactLogger = process.env.NEST_DEV_LOGGER === 'compact'
    ? new DevCompactLogger()
    : undefined;
  const app = await NestFactory.create(appModule, compactLogger ? { logger: compactLogger } : undefined);

  // 启用优雅关闭钩子：收到 SIGTERM 后等待进行中的请求处理完毕再退出
  // SAE 在滚动更新/缩容时会发送 SIGTERM，此钩子确保 NestJS 不会立即中断连接
  app.enableShutdownHooks();

  // Security headers (安全响应头 — Helmet 提供 15+ 种 HTTP 安全头保护)
  app.use(helmet());

  // WebSocket adapter — must be created with app reference so ws.Server
  // binds to the main HTTP server instead of spawning a standalone one.
  if (options.wsAdapter) {
    app.useWebSocketAdapter(options.wsAdapter(app));
  }

  // Global prefix
  if (options.globalPrefix) {
    app.setGlobalPrefix(options.globalPrefix);
  }

  // CORS — supports comma-separated origins, '*' for all, or wildcard
  // subdomains like '*.localhost:3006' to match 'anneng.localhost:3006' etc.
  const corsOrigins = process.env.CORS_ORIGINS || 'http://localhost:3000';
  if (corsOrigins.trim() === '*') {
    app.enableCors({ origin: '*' });
  } else {
    const entries = corsOrigins.split(',').map((o) => o.trim());
    const hasWildcard = entries.some((e) => e.includes('*'));

    if (hasWildcard) {
      // Build regex matchers for wildcard entries, keep plain strings as-is
      const matchers: Array<string | RegExp> = entries.map((entry) => {
        if (entry.includes('*')) {
          // e.g. "http://*.localhost:3006" → /^http:\/\/[^.]+\.localhost:3006$/
          const escaped = entry.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const pattern = escaped.replace('\\*', '[^.]+');
          return new RegExp(`^${pattern}$`);
        }
        return entry;
      });
      app.enableCors({
        origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
          // Allow requests with no origin (e.g. server-to-server, curl)
          if (!origin) return callback(null, true);
          const allowed = matchers.some((m) =>
            typeof m === 'string' ? m === origin : m.test(origin),
          );
          callback(allowed ? null : new Error(`CORS blocked: ${origin}`), allowed);
        },
        credentials: true,
      });
    } else {
      app.enableCors({
        origin: entries.length === 1 ? entries[0] : entries,
        credentials: true,
      });
    }
  }

  // Global pipes — SmartValidationPipe applies whitelist only to body params,
  // allowing meta-driven filter fields to pass through in query params.
  app.useGlobalPipes(new SmartValidationPipe());

  // Global interceptors & filters
  app.useGlobalInterceptors(new DecimalInterceptor(), new TransformInterceptor());
  app.useGlobalFilters(new HttpExceptionFilter());

  // Swagger / OpenAPI docs
  const swaggerPath = options.globalPrefix
    ? `${options.globalPrefix}/api/docs`
    : 'api/docs';
  const config = new DocumentBuilder()
    .setTitle(options.title)
    .setDescription(options.description)
    .setVersion(options.version || '0.1.0')
    .addBearerAuth()
    .build();
  const documentFactory = () => SwaggerModule.createDocument(app, config);
  SwaggerModule.setup(swaggerPath, app, documentFactory);

  // Global prefix
  if (options.globalPrefix) {
    app.setGlobalPrefix(options.globalPrefix);
  }

  const port = process.env.PORT || options.defaultPort || 3001;
  await app.listen(port);

  // 启动完成时输出精简日志摘要
  compactLogger?.flushSummary();

  const bootstrapLogger = new Logger('Bootstrap');
  bootstrapLogger.log(`Server running on http://localhost:${port}`);
  bootstrapLogger.log(`Swagger docs at http://localhost:${port}/${swaggerPath}`);

  return app;
}
