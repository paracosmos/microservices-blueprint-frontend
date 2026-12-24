import { ApiError } from '@blueprint/app/api-error';

import type { TextKey } from '@/i18n/text-key';

/** A text by its key, with what it names. */
interface ErrorText {
  key: TextKey;
  values?: { detail: string };
}

const CONFLICTS: Record<string, TextKey> = {
  'an admin cannot change their own account here': 'adminErrors.ownAccount',
  'revoke the admin role first': 'adminErrors.adminRole',
  'another change to this account is in progress, try again':
    'adminErrors.busy',
  'this version already exists': 'adminErrors.versionTaken',
  'this translation already exists': 'adminErrors.translationTaken',
  'another version takes effect at that time': 'adminErrors.timeTaken',
};

/** What a refusal means, wherever it came from; undefined for a failure. */
const refusalText = ({ status, detail }: ApiError): ErrorText | undefined => {
  switch (status) {
    case 400:
    case 422:
      return detail
        ? { key: 'adminErrors.invalidDetail', values: { detail } }
        : { key: 'adminErrors.invalid' };
    case 403:
      return { key: 'adminErrors.forbidden' };
    case 404:
      return { key: 'adminErrors.notFound' };
    case 429:
      return { key: 'adminErrors.rateLimited' };
    default:
      return undefined;
  }
};

export const readErrorText = (error: unknown): ErrorText =>
  (error instanceof ApiError ? refusalText(error) : undefined) ?? {
    key: 'adminErrors.loadFailed',
  };

/** A change that failed midway may have been made, so the reader is told to look. */
export const changeErrorText = (error: unknown): ErrorText => {
  if (error instanceof ApiError) {
    if (error.status === 409) {
      return {
        key: CONFLICTS[error.detail ?? ''] ?? 'adminErrors.conflict',
      };
    }
    if (error.status === 503) {
      return { key: 'adminErrors.unavailable' };
    }
    const refusal = refusalText(error);
    if (refusal) {
      return refusal;
    }
  }
  return { key: 'adminErrors.unknown' };
};
