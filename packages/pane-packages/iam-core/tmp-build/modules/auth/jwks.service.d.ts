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
export declare class JwksService {
    private readonly logger;
    private jwks;
    constructor();
    /**
     * Returns the JWK Set representation of the RS256 public key.
     */
    getJwks(): JwkSet;
    private initialize;
}
//# sourceMappingURL=jwks.service.d.ts.map