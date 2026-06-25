"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var InternalAuthGuard_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.InternalAuthGuard = void 0;
const common_1 = require("@nestjs/common");
const crypto = __importStar(require("crypto"));
/**
 * Guard that protects internal-only endpoints (e.g. /auth/introspect).
 * Validates the X-Internal-Service header against configured service keys.
 *
 * Service keys are configured via INTERNAL_SERVICE_KEYS env var:
 *   INTERNAL_SERVICE_KEYS=pane-mdm:secret1,pane-fms:secret2
 *
 * // TODO: In monolith, internal service auth may be simplified
 */
let InternalAuthGuard = InternalAuthGuard_1 = class InternalAuthGuard {
    logger = new common_1.Logger(InternalAuthGuard_1.name);
    serviceKeys;
    constructor() {
        this.serviceKeys = this.parseServiceKeys(process.env.INTERNAL_SERVICE_KEYS || '');
        if (this.serviceKeys.size === 0) {
            if (process.env.NODE_ENV === 'production') {
                throw new Error('INTERNAL_SERVICE_KEYS must be configured in production');
            }
            this.logger.warn('INTERNAL_SERVICE_KEYS not configured - allowing requests in development mode');
        }
    }
    canActivate(context) {
        if (this.serviceKeys.size === 0) {
            if (process.env.NODE_ENV === 'production') {
                throw new common_1.UnauthorizedException('Internal service authentication not configured');
            }
            // Development convenience: allow all requests when no keys configured
            return true;
        }
        const request = context.switchToHttp().getRequest();
        const serviceHeader = request.headers['x-internal-service'];
        const serviceKey = request.headers['x-internal-key'];
        if (!serviceHeader || !serviceKey) {
            throw new common_1.UnauthorizedException('Missing internal service credentials');
        }
        const expectedKey = this.serviceKeys.get(serviceHeader);
        if (!expectedKey) {
            throw new common_1.UnauthorizedException('Unknown service');
        }
        // Timing-safe comparison to prevent timing attacks
        const expectedBuf = Buffer.from(expectedKey);
        const actualBuf = Buffer.from(serviceKey);
        if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
            throw new common_1.UnauthorizedException('Invalid service key');
        }
        return true;
    }
    parseServiceKeys(raw) {
        const map = new Map();
        if (!raw.trim())
            return map;
        for (const entry of raw.split(',')) {
            const colonIdx = entry.indexOf(':');
            if (colonIdx === -1)
                continue;
            const name = entry.substring(0, colonIdx).trim();
            const key = entry.substring(colonIdx + 1).trim();
            if (name && key) {
                map.set(name, key);
            }
        }
        return map;
    }
};
exports.InternalAuthGuard = InternalAuthGuard;
exports.InternalAuthGuard = InternalAuthGuard = InternalAuthGuard_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [])
], InternalAuthGuard);
//# sourceMappingURL=internal-auth.guard.js.map