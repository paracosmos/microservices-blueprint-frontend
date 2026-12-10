import { sessionClaimsSchema, type SessionClaims } from '@blueprint/schema';
import {
  createRemoteJWKSet,
  errors,
  jwtVerify,
  type JWTVerifyGetKey,
} from 'jose';

import type { AuthConfig } from './config';

const keySets = new Map<string, JWTVerifyGetKey>();

/** One cached key set per JWKS URL; jose refetches it when a new kid appears. */
export function remoteKeys(jwksUrl: string): JWTVerifyGetKey {
  let keys = keySets.get(jwksUrl);
  if (!keys) {
    keys = createRemoteJWKSet(new URL(jwksUrl));
    keySets.set(jwksUrl, keys);
  }
  return keys;
}

const rejectedToken = [
  errors.JWTExpired,
  errors.JWTClaimValidationFailed,
  errors.JWTInvalid,
  errors.JWSInvalid,
  errors.JWSSignatureVerificationFailed,
  errors.JOSEAlgNotAllowed,
  errors.JWKSNoMatchingKey,
];

/** Verified claims, or null when the token is not acceptable. */
export async function verifyAccessToken(
  token: string,
  config: Pick<AuthConfig, 'jwksUrl' | 'issuer' | 'audience'>,
  keys: JWTVerifyGetKey = remoteKeys(config.jwksUrl),
): Promise<SessionClaims | null> {
  try {
    const { payload } = await jwtVerify(token, keys, {
      algorithms: ['RS256'],
      issuer: config.issuer,
      audience: config.audience,
    });
    const claims = sessionClaimsSchema.safeParse(payload);
    return claims.success ? claims.data : null;
  } catch (error) {
    if (!rejectedToken.some((type) => error instanceof type)) {
      console.error('access token verification failed', error);
    }
    return null;
  }
}
