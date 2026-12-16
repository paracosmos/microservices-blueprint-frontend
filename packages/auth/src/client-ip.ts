import { isIP } from 'node:net';

import type { AuthConfig } from './config';

const EDGE_SECRET_HEADER = 'x-edge-client-secret';
const EDGE_IP_HEADER = 'x-edge-client-ip';

const groupsOf = (part: string | undefined): string[] =>
  part ? part.split(':') : [];

/** The eight hex groups of an IPv6 address, or undefined when it has a zone. */
const ipv6Groups = (address: string): string[] | undefined => {
  // The URL parser writes every form of an address in one canonical way.
  const host = URL.parse(`http://[${address}]`)?.hostname.slice(1, -1);
  if (!host) {
    return undefined;
  }
  const [head, tail] = host.split('::').map(groupsOf);
  const start = head ?? [];
  const end = tail ?? [];
  const zeros = new Array<string>(8 - start.length - end.length).fill('0');
  return [...start, ...zeros, ...end];
};

const ipv4Of = (groups: string[]): string =>
  groups
    .map((group) => Number.parseInt(group, 16))
    .flatMap((value) => [Math.floor(value / 256), value % 256])
    .join('.');

/**
 * The address the edge counts a visitor by: an IPv4 address, or the /64 of an
 * IPv6 address, since one visitor usually holds a whole /64.
 */
export const clientIp = (headers: Headers, name: string) => {
  const address = headers.get(name)?.split(',')[0]?.trim() ?? '';
  const version = isIP(address);
  if (version !== 6) {
    return version === 4 ? address : undefined;
  }
  const groups = ipv6Groups(address);
  if (!groups) {
    return undefined;
  }
  // ::ffff:a.b.c.d is an IPv4 address; by /64 all of them would be one visitor.
  return groups.slice(0, 6).join(':') === '0:0:0:0:0:ffff'
    ? ipv4Of(groups.slice(6))
    : `${groups.slice(0, 4).join(':')}::`;
};

/** Headers that name the visitor to the edge's rate limits; none without EDGE_CLIENT_SECRET. */
export const edgeHeaders = (
  config: AuthConfig,
  incoming: Headers,
): Record<string, string> => {
  if (!config.edgeClientSecret) {
    return {};
  }
  const ip = clientIp(incoming, config.clientIpHeader);
  return {
    [EDGE_SECRET_HEADER]: config.edgeClientSecret,
    ...(ip ? { [EDGE_IP_HEADER]: ip } : {}),
  };
};
