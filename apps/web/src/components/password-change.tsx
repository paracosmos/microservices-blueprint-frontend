'use client';

import {
  cleanCodeInput,
  newPasswordSchema,
  ONE_TIME_CODE_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from '@blueprint/schema';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { Button } from '@blueprint/ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@blueprint/ui/components/card';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@blueprint/ui/components/field';
import { Input } from '@blueprint/ui/components/input';

import {
  changePassword,
  fetchSignInMethods,
  IdentityError,
  METHODS_KEY,
  PROBLEM,
} from '@/lib/identities';
import { codeErrorMessage } from '@/lib/mfa';

const changeFormSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, '현재 비밀번호를 입력해 주세요.')
      .max(PASSWORD_MAX_LENGTH, '비밀번호가 너무 깁니다.'),
    newPassword: newPasswordSchema,
    confirmation: z.string(),
    mfaCode: z.string(),
  })
  .refine(({ newPassword, confirmation }) => newPassword === confirmation, {
    path: ['confirmation'],
    message: '비밀번호가 서로 다릅니다.',
  });
type ChangeForm = z.infer<typeof changeFormSchema>;

/** The message for a change the backend refused. */
export const changeErrorMessage = (error: unknown): string => {
  const status = error instanceof IdentityError ? error.status : 0;
  if (status === 403 && error instanceof IdentityError) {
    if (error.type === PROBLEM.wrongPassword) {
      return '현재 비밀번호가 틀렸습니다.';
    }
    if (error.type === PROBLEM.codeRequired) {
      return '인증 앱의 6자리 코드나 복구 코드를 입력해 주세요.';
    }
    return codeErrorMessage(error);
  }
  switch (status) {
    case 400:
      return `새 비밀번호는 ${PASSWORD_MIN_LENGTH}자 이상 ${PASSWORD_MAX_LENGTH}자 이하여야 합니다.`;
    case 429:
      return '너무 많이 틀렸습니다. 잠시 후 다시 시도해 주세요.';
    case 503:
      return '비밀번호는 바뀌었지만 다른 기기의 로그인을 끝내지 못했습니다. 다시 시도해 주세요.';
    default:
      return '비밀번호를 바꾸지 못했습니다. 잠시 후 다시 시도해 주세요.';
  }
};

/**
 * Changes the password of a member who signs in with one. With two-step sign-in on, the backend
 * also asks for a fresh one-time code. Every session ends.
 */
export function PasswordChange() {
  const methods = useQuery({
    queryKey: METHODS_KEY,
    queryFn: fetchSignInMethods,
  });
  const needsCode = methods.data?.totpEnabled === true;
  const form = useForm<ChangeForm>({
    resolver: zodResolver(changeFormSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmation: '',
      mfaCode: '',
    },
  });
  const change = useMutation({
    mutationFn: changePassword,
    onSuccess: () => form.reset(),
  });
  const { errors } = form.formState;

  if (!methods.data?.password) {
    return null;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>비밀번호 변경</CardTitle>
        <CardDescription>바꾸면 모든 기기에서 로그아웃됩니다.</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          method="post"
          noValidate
          aria-label="비밀번호 변경"
          onSubmit={form.handleSubmit((values) => {
            if (needsCode && values.mfaCode.trim() === '') {
              form.setError('mfaCode', {
                message: '인증 앱의 6자리 코드나 복구 코드를 입력해 주세요.',
              });
              return;
            }
            change.mutate({
              currentPassword: values.currentPassword,
              newPassword: values.newPassword,
              mfaCode: needsCode ? values.mfaCode.trim() : undefined,
            });
          })}
        >
          <FieldGroup>
            <Field data-invalid={!!errors.currentPassword}>
              <FieldLabel htmlFor="current-password">현재 비밀번호</FieldLabel>
              <Input
                id="current-password"
                type="password"
                autoComplete="current-password"
                aria-invalid={!!errors.currentPassword}
                {...form.register('currentPassword')}
              />
              <FieldError errors={[errors.currentPassword]} />
            </Field>
            <Field data-invalid={!!errors.newPassword}>
              <FieldLabel htmlFor="new-password">새 비밀번호</FieldLabel>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                aria-invalid={!!errors.newPassword}
                {...form.register('newPassword')}
              />
              <FieldDescription>{PASSWORD_MIN_LENGTH}자 이상</FieldDescription>
              <FieldError errors={[errors.newPassword]} />
            </Field>
            <Field data-invalid={!!errors.confirmation}>
              <FieldLabel htmlFor="new-password-confirmation">
                새 비밀번호 확인
              </FieldLabel>
              <Input
                id="new-password-confirmation"
                type="password"
                autoComplete="new-password"
                aria-invalid={!!errors.confirmation}
                {...form.register('confirmation')}
              />
              <FieldError errors={[errors.confirmation]} />
            </Field>
            {needsCode ? (
              <Field data-invalid={!!errors.mfaCode}>
                <FieldLabel htmlFor="change-mfa-code">인증 앱 코드</FieldLabel>
                <Input
                  id="change-mfa-code"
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
            {change.isError ? (
              <FieldError>{changeErrorMessage(change.error)}</FieldError>
            ) : null}
            {change.isSuccess ? (
              <p role="status" className="text-sm text-muted-foreground">
                비밀번호를 바꿨습니다. 새 비밀번호로 다시 로그인해 주세요.
              </p>
            ) : null}
            <Field>
              <Button type="submit" disabled={change.isPending}>
                {change.isPending ? '바꾸는 중...' : '비밀번호 변경'}
              </Button>
            </Field>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
