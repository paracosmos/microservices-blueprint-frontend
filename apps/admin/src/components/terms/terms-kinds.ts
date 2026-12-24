import type { Terms } from '@blueprint/schema';

const KINDS = ['TOS', 'PRIVACY', 'MARKETING'] as const;

export const kindKey = (kind: Terms['kind']) => `termsKinds.${kind}` as const;

export const TERMS_KINDS = KINDS.map((value) => ({
  value,
  label: kindKey(value),
}));
