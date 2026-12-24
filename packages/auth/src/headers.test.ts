import { describe, expect, it } from 'vitest';

import {
  contentSecurityPolicy,
  createNonce,
  parseOrigins,
  securityHeaders,
} from './headers';

describe('contentSecurityPolicy', () => {
  it('allows scripts only with the nonce and forbids framing', () => {
    const policy = contentSecurityPolicy('abc', {
      isDevelopment: false,
      isSecure: true,
    });
    expect(policy).toContain("script-src 'self' 'nonce-abc' 'strict-dynamic'");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("worker-src 'self'");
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

describe('storage origins', () => {
  it('lets the browser upload to and show images from the store only', () => {
    const policy = contentSecurityPolicy('abc', {
      isDevelopment: false,
      isSecure: true,
      storageOrigins: ['https://store.example.com'],
    });
    expect(policy).toContain(
      "img-src 'self' blob: data: https://store.example.com",
    );
    expect(policy).toContain("connect-src 'self' https://store.example.com");
  });

  it('lets the browser only show images from the photo origins', () => {
    const policy = contentSecurityPolicy('abc', {
      isDevelopment: false,
      isSecure: true,
      imageOrigins: ['https://photos.example.com'],
    });
    expect(policy).toContain(
      "img-src 'self' blob: data: https://photos.example.com;",
    );
    expect(policy).toContain("connect-src 'self';");
  });

  it('keeps only valid origins from the list', () => {
    expect(
      parseOrigins(
        ' https://a.example.com/bucket , not a url,http://localhost:4010',
      ),
    ).toEqual(['https://a.example.com', 'http://localhost:4010']);
    expect(parseOrigins('javascript:alert(1),data:text/plain,x')).toEqual([]);
    expect(parseOrigins(undefined)).toEqual([]);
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
