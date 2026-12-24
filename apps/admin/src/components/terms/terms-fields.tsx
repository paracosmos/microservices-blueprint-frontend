'use client';

import { useValidationErrors } from '@blueprint/i18n/use-validation-errors';
import type { ComponentProps } from 'react';
import type { FieldError as FormError } from 'react-hook-form';

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from '@blueprint/ui/components/field';
import { Input } from '@blueprint/ui/components/input';
import { Textarea } from '@blueprint/ui/components/textarea';

interface TextFieldProps extends ComponentProps<typeof Input> {
  id: string;
  label: string;
  error?: FormError;
  hint?: string;
}

export const TextField = ({
  id,
  label,
  error,
  hint,
  ...input
}: TextFieldProps) => {
  const toErrors = useValidationErrors();
  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        aria-invalid={!!error}
        aria-describedby={`${id}-hint ${id}-error`}
        {...input}
      />
      {hint && <FieldDescription id={`${id}-hint`}>{hint}</FieldDescription>}
      <FieldError id={`${id}-error`} errors={toErrors(error)} />
    </Field>
  );
};

interface ContentFieldProps extends ComponentProps<typeof Textarea> {
  id: string;
  label: string;
  error?: FormError;
}

export const ContentField = ({
  id,
  label,
  error,
  ...textarea
}: ContentFieldProps) => {
  const toErrors = useValidationErrors();
  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Textarea
        id={id}
        rows={12}
        aria-invalid={!!error}
        aria-describedby={`${id}-error`}
        {...textarea}
      />
      <FieldError id={`${id}-error`} errors={toErrors(error)} />
    </Field>
  );
};
