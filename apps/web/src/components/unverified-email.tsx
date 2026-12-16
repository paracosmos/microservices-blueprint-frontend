'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { Button } from '@blueprint/ui/components/button';

import {
  sendErrorMessage,
  sendVerificationMail,
  statusOf,
} from '@/lib/email-verification';
import { METHODS_KEY } from '@/lib/identities';

const SENT_MESSAGE =
  '메일을 보냈습니다. 메일의 링크를 열어 인증을 마쳐 주세요.';

/** Tells the member that their email is not verified yet, and mails a new link. */
export function UnverifiedEmail() {
  const queryClient = useQueryClient();
  const send = useMutation({
    mutationFn: sendVerificationMail,
    onError: (error) => {
      // Verified meanwhile, for example in another tab.
      if (statusOf(error) === 409) {
        return queryClient.invalidateQueries({ queryKey: METHODS_KEY });
      }
    },
  });
  const failed = send.isError && statusOf(send.error) !== 409;
  const message = failed
    ? sendErrorMessage(send.error)
    : send.isSuccess && SENT_MESSAGE;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm">이메일 미인증</span>
        <Button
          variant="outline"
          size="sm"
          disabled={send.isPending}
          onClick={() => send.mutate()}
        >
          인증 메일 보내기
        </Button>
      </div>
      {/* Always there, so screen readers announce the text that appears in it. */}
      <p role="status" className="text-sm text-muted-foreground">
        {message}
      </p>
    </div>
  );
}
