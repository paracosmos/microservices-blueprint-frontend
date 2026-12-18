'use client';

import { useState, type SubmitEvent } from 'react';

import {
  cleanCodeInput,
  isOneTimeCode,
  ONE_TIME_CODE_MAX_LENGTH,
} from '@blueprint/schema';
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
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@blueprint/ui/components/field';
import { Input } from '@blueprint/ui/components/input';
import { useInFlight } from '@blueprint/ui/hooks/use-in-flight';

interface OneTimeCodeFormProps {
  title?: string;
  description?: string;
  /** Error from the last attempt, shown above the submit button. */
  error?: string | null;
  pending?: boolean;
  /** A returned promise keeps the form locked until it settles. */
  onSubmit: (code: string) => unknown;
  /** Leaves the code step, for example to sign in again. */
  onCancel?: () => void;
}

/** The second step of a sign-in: the 6-digit code from an authenticator app, or a recovery code. */
function OneTimeCodeForm({
  title = '2단계 인증',
  description = '인증 앱에 표시된 6자리 코드를 입력해 주세요. 휴대폰을 쓸 수 없다면 복구 코드를 입력하세요.',
  error,
  pending = false,
  onSubmit,
  onCancel,
}: OneTimeCodeFormProps) {
  const [code, setCode] = useState('');
  const complete = isOneTimeCode(code);
  const lock = useInFlight();

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          noValidate
          onSubmit={lock.guard((event: SubmitEvent<HTMLFormElement>) => {
            event.preventDefault();
            return complete ? onSubmit(code.trim()) : undefined;
          })}
        >
          <FieldGroup>
            <Field data-invalid={!!error}>
              <FieldLabel htmlFor="one-time-code">인증 코드</FieldLabel>
              <Input
                id="one-time-code"
                autoComplete="one-time-code"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={ONE_TIME_CODE_MAX_LENGTH}
                autoFocus
                aria-invalid={!!error}
                value={code}
                onChange={(event) =>
                  setCode(cleanCodeInput(event.target.value))
                }
              />
            </Field>
            {error ? <FieldError>{error}</FieldError> : null}
            <Field>
              <Button
                type="submit"
                loading={pending || lock.pending}
                disabled={!complete}
              >
                확인
              </Button>
              {onCancel ? (
                <Button type="button" variant="ghost" onClick={onCancel}>
                  다시 로그인
                </Button>
              ) : null}
            </Field>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}

export { OneTimeCodeForm, type OneTimeCodeFormProps };
