import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { beforeAll, describe, expect, it } from 'vitest';

import { verifyAccessToken } from './verify';

const config = {
  jwksUrl: 'http://unused.test/jwks.json',
  issuer: 'blueprint-auth',
  audience: 'blueprint',
};

let privateKey: CryptoKey;
let keys: ReturnType<typeof createLocalJWKSet>;

beforeAll(async () => {
  const pair = await generateKeyPair('RS256');
  privateKey = pair.privateKey;
  const jwk = {
    ...(await exportJWK(pair.publicKey)),
    kid: 'test',
    alg: 'RS256',
  };
  keys = createLocalJWKSet({ keys: [jwk] });
});

function token(claims: Record<string, unknown> = {}, expiresIn = '15m') {
  return new SignJWT({ role: 'admin', ...claims })
    .setProtectedHeader({ alg: 'RS256', kid: 'test' })
    .setSubject('u-kim')
    .setIssuer(config.issuer)
    .setAudience(config.audience)
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(privateKey);
}

describe('verifyAccessToken', () => {
  it('returns the claims of a valid token', async () => {
    const claims = await verifyAccessToken(await token(), config, keys);
    expect(claims).toMatchObject({ sub: 'u-kim', role: 'admin' });
  });

  it('rejects an expired token', async () => {
    const expired = await token({}, '-1m');
    expect(await verifyAccessToken(expired, config, keys)).toBeNull();
  });

  it('rejects a token for another audience', async () => {
    const other = await new SignJWT({})
      .setProtectedHeader({ alg: 'RS256', kid: 'test' })
      .setSubject('u-kim')
      .setIssuer(config.issuer)
      .setAudience('someone-else')
      .setIssuedAt()
      .setExpirationTime('15m')
      .sign(privateKey);
    expect(await verifyAccessToken(other, config, keys)).toBeNull();
  });

  it('rejects garbage', async () => {
    expect(await verifyAccessToken('not-a-jwt', config, keys)).toBeNull();
  });
});
