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
var JwksService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.JwksService = void 0;
const common_1 = require("@nestjs/common");
const crypto = __importStar(require("crypto"));
/**
 * Service that provides JWKS (JSON Web Key Set) endpoint data.
 * Extracts the RSA public key modulus (n) and exponent (e) from the
 * configured JWT_PUBLIC_KEY PEM and encodes them in base64url format.
 */
let JwksService = JwksService_1 = class JwksService {
    logger = new common_1.Logger(JwksService_1.name);
    jwks = null;
    constructor() {
        this.initialize();
    }
    /**
     * Returns the JWK Set representation of the RS256 public key.
     */
    getJwks() {
        if (!this.jwks) {
            this.initialize();
        }
        if (!this.jwks) {
            throw new Error('JWKS not available — ensure JWT_PUBLIC_KEY is configured');
        }
        return this.jwks;
    }
    initialize() {
        try {
            const publicKeyPem = process.env.JWT_PUBLIC_KEY;
            if (!publicKeyPem || publicKeyPem === 'dev-fallback-public-key') {
                this.logger.warn('JWT_PUBLIC_KEY not configured or using fallback — JWKS endpoint will not work');
                return;
            }
            const keyObject = crypto.createPublicKey({ key: publicKeyPem, format: 'pem' });
            const keyDetails = keyObject.export({ format: 'jwk' });
            if (!keyDetails.n || !keyDetails.e) {
                throw new Error('Invalid RSA public key: missing n or e');
            }
            this.jwks = {
                keys: [
                    {
                        kty: keyDetails.kty || 'RSA',
                        kid: 'iam-signing-key-2026',
                        use: 'sig',
                        alg: 'RS256',
                        n: keyDetails.n,
                        e: keyDetails.e,
                    },
                ],
            };
            this.logger.log('JWKS initialized successfully');
        }
        catch (error) {
            this.logger.error('Failed to initialize JWKS from JWT_PUBLIC_KEY', error);
        }
    }
};
exports.JwksService = JwksService;
exports.JwksService = JwksService = JwksService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [])
], JwksService);
//# sourceMappingURL=jwks.service.js.map