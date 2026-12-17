import { ApiError } from '@blueprint/app/api-error';

const CONFLICTS: Record<string, string> = {
  'an admin cannot change their own account here':
    '자기 계정은 여기서 바꿀 수 없습니다.',
  'revoke the admin role first':
    '관리자는 정지하거나 탈퇴시킬 수 없습니다. 운영자가 관리자 권한을 먼저 해제해야 합니다.',
  'another change to this account is in progress, try again':
    '이 회원의 다른 변경을 처리하고 있습니다. 잠시 뒤 다시 시도하세요.',
  'this version already exists':
    '같은 버전이 이미 있습니다. 버전을 바꿔 주세요.',
  'another version takes effect at that time':
    '같은 시각에 시행되는 버전이 있습니다. 시행 시각을 바꿔 주세요.',
};

const invalid = (detail?: string) =>
  `입력한 값을 확인하세요.${detail ? ` (${detail})` : ''}`;

/** What a refusal means, wherever it came from; undefined for a failure. */
const refusalMessage = ({ status, detail }: ApiError): string | undefined => {
  switch (status) {
    case 400:
    case 422:
      return invalid(detail);
    case 403:
      return '관리자 권한이 없거나 해제되었습니다.';
    case 404:
      return '대상이 없습니다. 목록을 새로 고치세요.';
    case 429:
      return '요청이 많습니다. 잠시 뒤 다시 시도해 주세요.';
    default:
      return undefined;
  }
};

export const readErrorMessage = (error: unknown) =>
  (error instanceof ApiError ? refusalMessage(error) : undefined) ??
  '불러오지 못했습니다.';

/** A change that failed midway may have been made, so the reader is told to look. */
export const changeErrorMessage = (error: unknown): string => {
  if (error instanceof ApiError) {
    if (error.status === 409) {
      return (
        CONFLICTS[error.detail ?? ''] ??
        '지금 상태에서는 처리할 수 없습니다. 새로 고친 뒤 확인하세요.'
      );
    }
    if (error.status === 503) {
      return '지금은 처리할 수 없습니다. 다시 시도해 주세요.';
    }
    const refusal = refusalMessage(error);
    if (refusal) {
      return refusal;
    }
  }
  return '처리됐는지 확인할 수 없습니다. 목록을 확인하세요.';
};
