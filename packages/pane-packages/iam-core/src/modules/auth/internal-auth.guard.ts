import { type CanActivate, type ExecutionContext, Injectable, UnauthorizedException, Logger } from '@nestjs/common';
import * as crypto from 'crypto';

/**
 * Guard that protects internal-only endpoints (e.g. /auth/introspect).
 * Validates the X-Internal-Service header against configured service keys.
 *
 * Service keys are configured via INTERNAL_SERVICE_KEYS env var:
 *   INTERNAL_SERVICE_KEYS=pane-mdm:secret1,pane-fms:secret2
 *
 * // TODO: In monolith, internal service auth may be simplified
 */
@Injectable()
export class InternalAuthGuard implements CanActivate {
  private readonly logger = new Logger(InternalAuthGuard.name);
  private readonly serviceKeys: Map<string, string>;

  constructor() {
    this.serviceKeys = this.parseServiceKeys(process.env.INTERNAL_SERVICE_KEYS || '');
    if (this.serviceKeys.size === 0) {
      if (process.env.NODE_ENV === 'production') {
        throw new Error('INTERNAL_SERVICE_KEYS must be configured in production');
      }
      this.logger.warn('INTERNAL_SERVICE_KEYS not configured - allowing requests in development mode');
    }
  }

  canActivate(context: ExecutionContext): boolean {
    if (this.serviceKeys.size === 0) {
      if (process.env.NODE_ENV === 'production') {
        throw new UnauthorizedException('Internal service authentication not configured');
      }
      // Development convenience: allow all requests when no keys configured
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const serviceHeader = request.headers['x-internal-service'] as string | undefined;
    const serviceKey = request.headers['x-internal-key'] as string | undefined;

    if (!serviceHeader || !serviceKey) {
      throw new UnauthorizedException('Missing internal service credentials');
    }

    const expectedKey = this.serviceKeys.get(serviceHeader);
    if (!expectedKey) {
      throw new UnauthorizedException('Unknown service');
    }

    // Timing-safe comparison to prevent timing attacks
    const expectedBuf = Buffer.from(expectedKey);
    const actualBuf = Buffer.from(serviceKey);
    if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
      throw new UnauthorizedException('Invalid service key');
    }

    return true;
  }

  private parseServiceKeys(raw: string): Map<string, string> {
    const map = new Map<string, string>();
    if (!raw.trim()) return map;
    for (const entry of raw.split(',')) {
      const colonIdx = entry.indexOf(':');
      if (colonIdx === -1) continue;
      const name = entry.substring(0, colonIdx).trim();
      const key = entry.substring(colonIdx + 1).trim();
      if (name && key) {
        map.set(name, key);
      }
    }
    return map;
  }
}
