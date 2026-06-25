import { Injectable, Logger } from '@nestjs/common';
import * as crypto from 'crypto';

export interface JwkKey {
  kty: string;
  kid: string;
  use: string;
  alg: string;
  n: string;
  e: string;
}

export interface JwkSet {
  keys: JwkKey[];
}

/**
 * Service that provides JWKS (JSON Web Key Set) endpoint data.
 * Extracts the RSA public key modulus (n) and exponent (e) from the
 * configured JWT_PUBLIC_KEY PEM and encodes them in base64url format.
 */
@Injectable()
export class JwksService {
  private readonly logger = new Logger(JwksService.name);
  private jwks: JwkSet | null = null;

  constructor() {
    this.initialize();
  }

  /**
   * Returns the JWK Set representation of the RS256 public key.
   */
  getJwks(): JwkSet {
    if (!this.jwks) {
      this.initialize();
    }
    if (!this.jwks) {
      throw new Error('JWKS not available — ensure JWT_PUBLIC_KEY is configured');
    }
    return this.jwks;
  }

  private initialize(): void {
    try {
      // SAE/Docker 环境变量中 PEM 密鑰的换行以 \n 字面量存储（单行限制），
      // 必须还原为真实换行再传入 createPublicKey，否则报 DECODER routines::unsupported。
      const publicKeyPem = process.env.JWT_PUBLIC_KEY?.replace(/\\n/g, '\n');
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
    } catch (error) {
      this.logger.error('Failed to initialize JWKS from JWT_PUBLIC_KEY', error);
    }
  }
}
