import { describe, expect, it } from 'vitest';

import { clientIp, edgeHeaders } from './client-ip';
import { loadAuthConfig } from './config';

const from = (value: string) =>
  clientIp(new Headers({ 'x-real-ip': value }), 'x-real-ip');

describe('clientIp', () => {
  it.each([
    ['an IPv4 address', '203.0.113.9', '203.0.113.9'],
    ['the first of a list', ' 203.0.113.9 , 10.0.0.1', '203.0.113.9'],
    ['an IPv6 address by its /64', '2001:db8:1:2:3:4:5:6', '2001:db8:1:2::'],
    ['a short IPv6 address', '2001:DB8::1', '2001:db8:0:0::'],
    ['a gap inside the /64', '2001:db8::2:3:4:5:6', '2001:db8:0:2::'],
    ['the loopback address', '::1', '0:0:0:0::'],
    ['IPv4 inside IPv6 as IPv4', '::ffff:203.0.113.9', '203.0.113.9'],
    ['the same in hex', '::FFFF:cb00:7109', '203.0.113.9'],
  ])('reads %s', (_name, value, expected) => {
    expect(from(value)).toBe(expected);
  });

  it('gives two addresses of one /64 the same value', () => {
    expect(from('2001:db8:1:2::1')).toBe(from('2001:db8:1:2:ffff::9'));
    expect(from('2001:db8:1:2::1')).not.toBe(from('2001:db8:1:3::1'));
  });

  it.each(['', 'unknown', '203.0.113', '203.0.113.9:443', 'fe80::1%eth0'])(
    'ignores %j',
    (value) => {
      expect(from(value)).toBeUndefined();
    },
  );

  it('ignores a missing header', () => {
    expect(clientIp(new Headers(), 'x-real-ip')).toBeUndefined();
  });
});

describe('edgeHeaders', () => {
  const env = {
    API_BASE_URL: 'http://edge.test',
    AUTH_ISSUER: 'blueprint-auth',
    AUTH_AUDIENCE: 'blueprint',
  };
  const secret = 's'.repeat(43);

  it('sends nothing without a secret', () => {
    const incoming = new Headers({ 'x-real-ip': '203.0.113.9' });
    expect(edgeHeaders(loadAuthConfig(env), incoming)).toEqual({});
  });

  it('reads the configured header', () => {
    const config = loadAuthConfig({
      ...env,
      EDGE_CLIENT_SECRET: secret,
      CLIENT_IP_HEADER: 'x-forwarded-for',
    });
    const incoming = new Headers({
      'x-forwarded-for': '203.0.113.9',
      'x-real-ip': '192.0.2.1',
    });
    expect(edgeHeaders(config, incoming)).toEqual({
      'x-edge-client-secret': secret,
      'x-edge-client-ip': '203.0.113.9',
    });
  });

  it('sends the secret alone when the address is unusable', () => {
    const config = loadAuthConfig({ ...env, EDGE_CLIENT_SECRET: secret });
    expect(edgeHeaders(config, new Headers())).toEqual({
      'x-edge-client-secret': secret,
    });
  });
});
