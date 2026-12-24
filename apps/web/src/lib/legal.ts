/**
 * Facts the privacy policy and the terms of service state about this deployment.
 * A fork that runs its own service changes these to its own operator and contact.
 */
export const LEGAL = {
  serviceName: 'Microservices blueprint',
  operator: {
    ko: 'microservices-blueprint 프로젝트 운영자',
    en: 'The operator of the microservices-blueprint project',
  },
  contactUrl:
    'https://github.com/paracosmos/microservices-blueprint-frontend/issues',
  effectiveDate: { privacy: '2026-12-23', terms: '2026-12-16' },
} as const;

export const PRIVACY_PATH = '/privacy';
export const TERMS_PATH = '/terms';
