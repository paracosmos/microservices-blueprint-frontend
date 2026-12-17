'use client';

import { newTermsSchema, type NewTerms } from '@blueprint/schema';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import {
  useState,
  useSyncExternalStore,
  type ComponentProps,
  type SubmitEvent,
} from 'react';
import { useForm, type FieldError as FormError } from 'react-hook-form';

import { Button } from '@blueprint/ui/components/button';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@blueprint/ui/components/field';
import { Input } from '@blueprint/ui/components/input';
import {
  NativeSelect,
  NativeSelectOption,
} from '@blueprint/ui/components/native-select';
import { Textarea } from '@blueprint/ui/components/textarea';

import { ConfirmDialog } from '@/components/reason-dialog';
import { publishTerms } from '@/lib/admin-api';
import { TERMS_PATH } from '@/lib/routes';

import { kindLabel, TERMS_KINDS } from './terms-kinds';

const never = () => () => {};
/** The browser's time zone; the server cannot know it. */
const useTimeZone = () =>
  useSyncExternalStore(
    never,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    () => '',
  );

interface TextFieldProps extends ComponentProps<typeof Input> {
  id: string;
  label: string;
  error?: FormError;
  hint?: string;
}

const TextField = ({ id, label, error, hint, ...input }: TextFieldProps) => (
  <Field data-invalid={!!error}>
    <FieldLabel htmlFor={id}>{label}</FieldLabel>
    <Input
      id={id}
      aria-invalid={!!error}
      aria-describedby={`${id}-hint ${id}-error`}
      {...input}
    />
    {hint && <FieldDescription id={`${id}-hint`}>{hint}</FieldDescription>}
    <FieldError id={`${id}-error`} errors={[error]} />
  </Field>
);

interface SummaryProps {
  terms: NewTerms;
  timeZone: string;
}

const Summary = ({ terms, timeZone }: SummaryProps) => (
  <div className="flex flex-col gap-2">
    <p>발행한 약관은 고치거나 지울 수 없습니다.</p>
    <ul>
      <li>종류: {kindLabel(terms.kind)}</li>
      <li>버전: {terms.version}</li>
      <li>
        시행 시각:{' '}
        {terms.effectiveAt
          ? `${terms.effectiveAt.replace('T', ' ')} (${timeZone})`
          : '발행 즉시'}
      </li>
    </ul>
    {terms.required && (
      <p>
        새로 가입하는 회원부터 동의를 받습니다. 기존 회원에게 다시 동의를 받는
        화면은 아직 없습니다.
      </p>
    )}
  </div>
);

/** Writes a new version of the terms and publishes it once confirmed. */
export const TermsForm = () => {
  const router = useRouter();
  const timeZone = useTimeZone();
  const [confirming, setConfirming] = useState<NewTerms | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<NewTerms>({
    resolver: zodResolver(newTermsSchema),
    defaultValues: {
      kind: 'TOS',
      version: '',
      title: '',
      content: '',
      contentUrl: '',
      required: true,
      effectiveAt: '',
    },
  });

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    const time = event.currentTarget.elements.namedItem('effectiveAt');
    if (time instanceof HTMLInputElement && time.validity.badInput) {
      // A half-filled time reads as empty, which would publish at once.
      event.preventDefault();
      setError('effectiveAt', {
        message: '날짜와 시각을 모두 입력하거나 모두 지우세요.',
      });
      time.focus();
      return;
    }
    void handleSubmit((terms) => {
      setConfirming(terms);
      setIsOpen(true);
    })(event);
  };

  return (
    <form noValidate className="max-w-2xl" onSubmit={submit}>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="kind">종류</FieldLabel>
          <NativeSelect id="kind" {...register('kind')}>
            {TERMS_KINDS.map(({ value, label }) => (
              <NativeSelectOption key={value} value={value}>
                {label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <TextField
          id="version"
          label="버전"
          error={errors.version}
          {...register('version')}
        />
        <TextField
          id="title"
          label="제목"
          error={errors.title}
          {...register('title')}
        />
        <Field data-invalid={!!errors.content}>
          <FieldLabel htmlFor="content">내용</FieldLabel>
          <Textarea
            id="content"
            rows={12}
            aria-invalid={!!errors.content}
            aria-describedby="content-error"
            {...register('content')}
          />
          <FieldError id="content-error" errors={[errors.content]} />
        </Field>
        <TextField
          id="contentUrl"
          label="링크 (선택)"
          type="url"
          error={errors.contentUrl}
          {...register('contentUrl')}
        />
        <Field orientation="horizontal">
          <input id="required" type="checkbox" {...register('required')} />
          <FieldLabel htmlFor="required">가입할 때 꼭 동의해야 함</FieldLabel>
        </Field>
        <TextField
          id="effectiveAt"
          label="시행 시각 (선택)"
          type="datetime-local"
          hint={`비우면 바로 시행합니다. 시간대: ${timeZone}`}
          error={errors.effectiveAt}
          {...register('effectiveAt')}
        />
        <Field>
          <Button type="submit">발행</Button>
        </Field>
      </FieldGroup>
      {confirming && (
        <ConfirmDialog
          open={isOpen}
          onOpenChange={setIsOpen}
          title="이 약관을 발행할까요?"
          description={<Summary terms={confirming} timeZone={timeZone} />}
          confirmLabel="발행하기"
          action={() => publishTerms(confirming)}
          onDone={() => router.push(TERMS_PATH)}
        />
      )}
    </form>
  );
};
