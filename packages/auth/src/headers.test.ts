import { describe, expect, it } from 'vitest';

import { contentSecurityPolicy, createNonce, securityHeaders } from './headers';

describe('contentSecurityPolicy', () => {
  it('allows scripts only with the nonce and forbids framing', () => {
    const policy = contentSecurityPolicy('abc', {
      isDevelopment: false,
      isSecure: true,
    });
    expect(policy).toContain("script-src 'self' 'nonce-abc' 'strict-dynamic'");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain('upgrade-insecure-requests');
    expect(policy).not.toContain('unsafe-eval');
    expect(policy).toContain("style-src 'self' 'nonce-abc'");
  });

  it('adds eval for development and skips the upgrade on plain http', () => {
    const policy = contentSecurityPolicy('abc', {
      isDevelopment: true,
      isSecure: false,
    });
    expect(policy).toContain("'unsafe-eval'");
    expect(policy).toContain("style-src 'self' 'unsafe-inline'");
    expect(policy).not.toContain('upgrade-insecure-requests');
  });
});

describe('createNonce', () => {
  it('differs on every call', () => {
    expect(createNonce()).not.toBe(createNonce());
  });
});

describe('securityHeaders', () => {
  it('sends HSTS only on a secure deployment', () => {
    expect(securityHeaders(true)['strict-transport-security']).toContain(
      'max-age=',
    );
    expect(securityHeaders(false)).not.toHaveProperty(
      'strict-transport-security',
    );
    expect(securityHeaders(false)['x-content-type-options']).toBe('nosniff');
  });
});
