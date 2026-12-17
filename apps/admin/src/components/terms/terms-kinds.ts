import type { Terms } from '@blueprint/schema';

export const TERMS_KINDS: { value: Terms['kind']; label: string }[] = [
  { value: 'TOS', label: '이용약관' },
  { value: 'PRIVACY', label: '개인정보 처리' },
  { value: 'MARKETING', label: '마케팅 수신' },
];

export const kindLabel = (kind: Terms['kind']) =>
  TERMS_KINDS.find(({ value }) => value === kind)?.label ?? kind;
