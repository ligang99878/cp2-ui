import { type CanActivate, type ExecutionContext } from '@nestjs/common';
/**
 * Guard that protects internal-only endpoints (e.g. /auth/introspect).
 * Validates the X-Internal-Service header against configured service keys.
 *
 * Service keys are configured via INTERNAL_SERVICE_KEYS env var:
 *   INTERNAL_SERVICE_KEYS=pane-mdm:secret1,pane-fms:secret2
 *
 * // TODO: In monolith, internal service auth may be simplified
 */
export declare class InternalAuthGuard implements CanActivate {
    private readonly logger;
    private readonly serviceKeys;
    constructor();
    canActivate(context: ExecutionContext): boolean;
    private parseServiceKeys;
}
//# sourceMappingURL=internal-auth.guard.d.ts.map