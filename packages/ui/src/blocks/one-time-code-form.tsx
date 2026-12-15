'use client';

import { useState } from 'react';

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

interface OneTimeCodeFormProps {
  title?: string;
  description?: string;
  /** Error from the last attempt, shown above the submit button. */
  error?: string | null;
  pending?: boolean;
  onSubmit: (code: string) => void;
  /** Leaves the code step, for example to sign in again. */
  onCancel?: () => void;
}

/** The second step of a sign-in: the 6-digit code from an authenticator app. */
function OneTimeCodeForm({
  title = 'Two-step verification',
  description = 'Enter the 6-digit code from your authenticator app.',
  error,
  pending = false,
  onSubmit,
  onCancel,
}: OneTimeCodeFormProps) {
  const [code, setCode] = useState('');
  const complete = /^\d{6}$/.test(code);

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            if (complete) {
              onSubmit(code);
            }
          }}
        >
          <FieldGroup>
            <Field data-invalid={!!error}>
              <FieldLabel htmlFor="one-time-code">Code</FieldLabel>
              <Input
                id="one-time-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                autoFocus
                aria-invalid={!!error}
                value={code}
                onChange={(event) =>
                  setCode(event.target.value.replace(/\D/g, '').slice(0, 6))
                }
              />
            </Field>
            {error ? <FieldError>{error}</FieldError> : null}
            <Field>
              <Button type="submit" disabled={pending || !complete}>
                {pending ? 'Checking...' : 'Verify'}
              </Button>
              {onCancel ? (
                <Button type="button" variant="ghost" onClick={onCancel}>
                  Sign in again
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
