'use client';

import {
  cleanCodeInput,
  isOneTimeCode,
  newPasswordSchema,
  ONE_TIME_CODE_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  resetCodeSchema,
} from '@blueprint/schema';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { Button } from '@blueprint/ui/components/button';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@blueprint/ui/components/field';
import { Input } from '@blueprint/ui/components/input';
import { useInFlight } from '@blueprint/ui/hooks/use-in-flight';

import {
  IdentityError,
  linkLocal,
  METHODS_KEY,
  sendLocalCode,
} from '@/lib/identities';
import {
  CODE_NEEDED_MESSAGE,
  HELD_MESSAGE,
  stepUpErrorMessage,
} from '@/lib/mfa';

const localFormSchema = z
  .object({
    code: resetCodeSchema,
    password: newPasswordSchema,
    confirmation: z.string(),
    mfaCode: z.string(),
  })
  .refine(({ password, confirmation }) => password === confirmation, {
    path: ['confirmation'],
    message: '비밀번호가 서로 다릅니다.',
  });
type LocalFormInput = z.input<typeof localFormSchema>;
type LocalForm = z.output<typeof localFormSchema>;

const statusOf = (error: unknown) =>
  error instanceof IdentityError ? error.status : 0;

/** The message for a code that was not sent. */
export const sendErrorMessage = (error: unknown): string => {
  switch (statusOf(error)) {
    case 409:
      return '이미 이메일·비밀번호 로그인이 연결되어 있습니다.';
    case 429:
      return '방금 코드를 보냈습니다. 1분 뒤에 다시 요청해 주세요.';
    default:
      return '코드를 보내지 못했습니다. 잠시 후 다시 시도해 주세요.';
  }
};

/** The message for a link the backend refused. */
export const linkErrorMessage = (error: unknown): string => {
  if (error instanceof IdentityError && error.status === 403) {
    return stepUpErrorMessage(error);
  }
  switch (statusOf(error)) {
    case 400:
      return '메일로 받은 코드가 틀렸거나 만료되었습니다. 코드를 다시 받아 주세요.';
    case 409:
      return '이미 이메일·비밀번호 로그인이 연결되어 있습니다.';
    case 423:
      return HELD_MESSAGE;
    case 429:
      return '잘못된 코드를 너무 많이 입력했습니다. 잠시 후 다시 시도해 주세요.';
    default:
      return '연결하지 못했습니다. 잠시 후 다시 시도해 주세요.';
  }
};

interface LocalSignInProps {
  /** The member has two-step sign-in on: linking needs a fresh one-time code. */
  needsCode: boolean;
  /** Called once the backend has linked it. */
  onLinked?: () => void;
}

/**
 * Adds an email and password sign-in (the `local` identity) to an account made with Google or
 * GitHub: a code mailed to the account address, then the new password.
 */
export function LocalSignIn({
  needsCode,
  onLinked,
}: Readonly<LocalSignInProps>) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const openButton = useRef<HTMLButtonElement>(null);
  const sendButton = useRef<HTMLButtonElement>(null);
  const opened = useRef(false);
  useEffect(() => {
    if (open) {
      opened.current = true;
      sendButton.current?.focus();
    } else if (opened.current) {
      openButton.current?.focus();
    }
  }, [open]);
  const send = useMutation({ mutationFn: sendLocalCode });
  const link = useMutation({
    mutationFn: linkLocal,
    onSuccess: () => {
      onLinked?.();
      return queryClient.invalidateQueries({ queryKey: METHODS_KEY });
    },
  });
  const form = useForm<LocalFormInput, unknown, LocalForm>({
    resolver: zodResolver(localFormSchema),
    defaultValues: { code: '', password: '', confirmation: '', mfaCode: '' },
  });
  const { errors } = form.formState;
  const lock = useInFlight();

  if (!open) {
    return (
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm">
          이메일·비밀번호
          <span className="text-muted-foreground"> · 연결 안 됨</span>
        </span>
        <Button
          ref={openButton}
          variant="outline"
          size="sm"
          onClick={() => {
            send.reset();
            link.reset();
            form.reset();
            setOpen(true);
          }}
        >
          연결
        </Button>
      </div>
    );
  }

  return (
    <form
      method="post"
      noValidate
      aria-label="이메일·비밀번호 로그인 연결"
      onSubmit={lock.guard(
        form.handleSubmit((values) => {
          if (needsCode && !isOneTimeCode(values.mfaCode)) {
            form.setError('mfaCode', { message: CODE_NEEDED_MESSAGE });
            return;
          }
          return link.mutateAsync({
            code: values.code,
            password: values.password,
            mfaCode: needsCode ? values.mfaCode.trim() : undefined,
          });
        }),
      )}
    >
      <FieldGroup>
        <Field>
          <FieldDescription>
            계정 이메일로 코드를 보내 본인 확인을 한 뒤 비밀번호를 정합니다.
            연결하면 이메일과 비밀번호로도 로그인할 수 있습니다.
          </FieldDescription>
          <Button
            ref={sendButton}
            type="button"
            variant="outline"
            onClick={() => send.mutateAsync()}
          >
            {send.isSuccess ? '코드 다시 받기' : '코드 받기'}
          </Button>
          {send.isSuccess ? (
            <FieldDescription role="status">
              계정 이메일로 코드를 보냈습니다. 10분 안에 입력해 주세요.
            </FieldDescription>
          ) : null}
          {send.isError ? (
            <FieldError>{sendErrorMessage(send.error)}</FieldError>
          ) : null}
        </Field>
        <Field data-invalid={!!errors.code}>
          <FieldLabel htmlFor="local-code">메일로 받은 코드</FieldLabel>
          <Input
            id="local-code"
            autoComplete="one-time-code"
            autoCapitalize="characters"
            spellCheck={false}
            aria-invalid={!!errors.code}
            {...form.register('code')}
          />
          <FieldError errors={[errors.code]} />
        </Field>
        <Field data-invalid={!!errors.password}>
          <FieldLabel htmlFor="local-password">새 비밀번호</FieldLabel>
          <Input
            id="local-password"
            type="password"
            autoComplete="new-password"
            aria-invalid={!!errors.password}
            {...form.register('password')}
          />
          <FieldDescription>{PASSWORD_MIN_LENGTH}자 이상</FieldDescription>
          <FieldError errors={[errors.password]} />
        </Field>
        <Field data-invalid={!!errors.confirmation}>
          <FieldLabel htmlFor="local-confirmation">새 비밀번호 확인</FieldLabel>
          <Input
            id="local-confirmation"
            type="password"
            autoComplete="new-password"
            aria-invalid={!!errors.confirmation}
            {...form.register('confirmation')}
          />
          <FieldError errors={[errors.confirmation]} />
        </Field>
        {needsCode ? (
          <Field data-invalid={!!errors.mfaCode}>
            <FieldLabel htmlFor="local-mfa-code">인증 앱 코드</FieldLabel>
            <Input
              id="local-mfa-code"
              autoComplete="one-time-code"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={ONE_TIME_CODE_MAX_LENGTH}
              aria-invalid={!!errors.mfaCode}
              {...form.register('mfaCode', {
                setValueAs: (value: string) => cleanCodeInput(value),
              })}
            />
            <FieldError errors={[errors.mfaCode]} />
          </Field>
        ) : null}
        {link.isError ? (
          <FieldError>{linkErrorMessage(link.error)}</FieldError>
        ) : null}
        <Field orientation="horizontal">
          <Button type="submit" loading={lock.pending}>
            연결
          </Button>
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
            취소
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
}
