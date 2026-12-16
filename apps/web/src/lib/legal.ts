/**
 * Facts the privacy policy and the terms of service state about this deployment.
 * A fork that runs its own service changes these to its own operator and contact.
 */
export const LEGAL = {
  serviceName: 'Microservices blueprint',
  operator: 'microservices-blueprint 프로젝트 운영자',
  contactUrl:
    'https://github.com/paracosmos/microservices-blueprint-frontend/issues',
  effectiveDate: '2026-12-16',
} as const;

export const PRIVACY_PATH = '/privacy';
export const TERMS_PATH = '/terms';
