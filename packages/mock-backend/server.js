#!/usr/bin/env node
// Implements the slice of the backend API the front ends use, with the same
// paths, payloads and RS256 tokens, plus a refresh endpoint and a role claim.
import { randomBytes, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';

import {
  exportJWK,
  generateKeyPair,
  jwtVerify,
  SignJWT,
  createLocalJWKSet,
} from 'jose';

const port = Number(process.env.MOCK_BACKEND_PORT ?? 4010);
const accessTtl = Number(process.env.MOCK_ACCESS_TTL_SECS ?? 900);
const REFRESH_TTL_SECS = 1_209_600;
const issuer = 'blueprint-auth';
const audience = 'blueprint';

const users = new Map([
  ['kim@example.com', { id: 'u-kim', nickname: 'kim', role: undefined }],
  ['admin@example.com', { id: 'u-admin', nickname: 'admin', role: 'admin' }],
]);
// Test-only credential shared by the mock accounts.
const knownSecret = 'correct-horse-battery';
const refreshTokens = new Map();

const { publicKey, privateKey } = await generateKeyPair('RS256');
const jwks = {
  keys: [
    { ...(await exportJWK(publicKey)), kid: 'mock', alg: 'RS256', use: 'sig' },
  ],
};
const keys = createLocalJWKSet(jwks);

async function issueTokens(email) {
  const user = users.get(email);
  const accessToken = await new SignJWT(user.role ? { role: user.role } : {})
    .setProtectedHeader({ alg: 'RS256', kid: 'mock' })
    .setSubject(user.id)
    .setIssuer(issuer)
    .setAudience(audience)
    .setIssuedAt()
    .setJti(randomUUID())
    .setExpirationTime(`${accessTtl}s`)
    .sign(privateKey);
  const refreshToken = randomBytes(32).toString('base64url');
  refreshTokens.set(refreshToken, email);
  return {
    accessToken,
    tokenType: 'Bearer',
    expiresIn: accessTtl,
    refreshToken,
    refreshExpiresIn: REFRESH_TTL_SECS,
  };
}

async function readJson(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return null;
  }
}

function send(response, status, body) {
  response.writeHead(status, {
    'cache-control': 'no-store',
    ...(body ? { 'content-type': 'application/json' } : {}),
  });
  response.end(body ? JSON.stringify(body) : undefined);
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url, `http://localhost:${port}`);
  const route = `${request.method} ${url.pathname}`;

  if (route === 'GET /.well-known/jwks.json') return send(response, 200, jwks);
  if (route === 'GET /health') return send(response, 200, { status: 'ok' });

  if (route === 'POST /api/v1/auth/signin') {
    const body = await readJson(request);
    if (!users.has(body?.email) || body?.password !== knownSecret) {
      return send(response, 401, { title: 'Unauthorized', status: 401 });
    }
    return send(response, 200, await issueTokens(body.email));
  }

  if (route === 'POST /api/v1/auth/refresh') {
    const body = await readJson(request);
    const email = refreshTokens.get(body?.refreshToken);
    if (!email)
      return send(response, 401, { title: 'Unauthorized', status: 401 });
    refreshTokens.delete(body.refreshToken);
    return send(response, 200, await issueTokens(email));
  }

  if (route === 'POST /api/v1/auth/signout') {
    const body = await readJson(request);
    refreshTokens.delete(body?.refreshToken);
    return send(response, 204);
  }

  if (route === 'GET /api/v1/users/me') {
    const token = request.headers.authorization?.replace(/^Bearer /, '');
    try {
      const { payload } = await jwtVerify(token ?? '', keys, {
        issuer,
        audience,
      });
      const [email, user] = [...users].find(([, u]) => u.id === payload.sub);
      return send(response, 200, {
        id: user.id,
        email,
        nickname: user.nickname,
      });
    } catch {
      return send(response, 401, { title: 'Unauthorized', status: 401 });
    }
  }

  send(response, 404, { title: 'Not Found', status: 404 });
});

server.listen(port, () => {
  console.warn(`mock backend on http://localhost:${port}`);
});
