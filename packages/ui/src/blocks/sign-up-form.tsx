'use client';

import {
  PASSWORD_MIN_LENGTH,
  signUpSchema,
  type SignUp,
  type Terms,
} from '@blueprint/schema';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo, useState } from 'react';
import { useController, useForm, type Control } from 'react-hook-form';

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
  FieldLegend,
  FieldSet,
} from '@blueprint/ui/components/field';
import { Input } from '@blueprint/ui/components/input';
import { useInFlight } from '@blueprint/ui/hooks/use-in-flight';

interface SignUpFormProps {
  /** Terms versions in effect; without any, the form asks for no agreement. */
  terms?: Terms[];
  /** Error from the last attempt, shown above the submit button. */
  error?: string | null;
  pending?: boolean;
  /** A returned promise keeps the form locked until it settles. */
  onSubmit: (values: SignUp) => unknown;
}

const withRequiredTerms = (terms: Terms[]) =>
  signUpSchema.extend({
    agreedTermsIds: signUpSchema.shape.agreedTermsIds.refine(
      (ids) => terms.every(({ id, required }) => !required || ids.includes(id)),
      '필수 약관에 모두 동의해 주세요.',
    ),
  });

const isWebUrl = (url: string | null | undefined): url is string =>
  !!url && /^https?:\/\//i.test(url);

const checkboxClass = 'size-4 shrink-0 accent-primary';

/** Agreement to each terms version, with the text the member agrees to. */
function TermsAgreement({
  terms,
  control,
}: Readonly<{ terms: Terms[]; control: Control<SignUp> }>) {
  const {
    field: { value: agreed, onChange, onBlur, ref },
    fieldState: { error },
  } = useController({ control, name: 'agreedTermsIds' });
  const isMissing = (item: Terms) => item.required && !agreed.includes(item.id);
  // A failed submit focuses the first item that still needs agreement.
  const focusIndex = Math.max(0, terms.findIndex(isMissing));
  const toggle = (id: string, checked: boolean) =>
    onChange(
      checked ? [...agreed, id] : agreed.filter((other) => other !== id),
    );

  return (
    <FieldSet
      className="min-w-0"
      aria-describedby={error ? 'terms-error' : undefined}
    >
      <FieldLegend variant="label">약관 동의</FieldLegend>
      {terms.length > 1 ? (
        <FieldLabel>
          <input
            type="checkbox"
            className={checkboxClass}
            checked={agreed.length === terms.length}
            onChange={(event) =>
              onChange(event.target.checked ? terms.map(({ id }) => id) : [])
            }
            onBlur={onBlur}
          />
          <span>전체 동의</span>
        </FieldLabel>
      ) : null}
      {terms.map((item, index) => (
        <div key={item.id} className="flex flex-col gap-1.5">
          <FieldLabel>
            <input
              ref={index === focusIndex ? ref : undefined}
              type="checkbox"
              className={checkboxClass}
              checked={agreed.includes(item.id)}
              aria-invalid={!!error && isMissing(item)}
              onChange={(event) => toggle(item.id, event.target.checked)}
              onBlur={onBlur}
            />
            <span>
              {item.required ? '[필수]' : '[선택]'} {item.title}
            </span>
          </FieldLabel>
          <details className="pl-6 text-xs text-muted-foreground">
            <summary className="w-fit cursor-pointer">
              {item.title} 내용 보기
            </summary>
            <div className="mt-1.5 rounded-lg border p-2 wrap-anywhere whitespace-pre-wrap">
              {item.content}
            </div>
            {isWebUrl(item.contentUrl) ? (
              <a
                href={item.contentUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1.5 inline-block underline"
              >
                {item.title} 새 탭에서 보기
              </a>
            ) : null}
          </details>
        </div>
      ))}
      <FieldError id="terms-error" errors={[error]} />
    </FieldSet>
  );
}

/** Sign-up card for a local account: email, password, nickname and terms. */
function SignUpForm({
  terms = [],
  error,
  pending = false,
  onSubmit,
}: SignUpFormProps) {
  const schema = useMemo(() => withRequiredTerms(terms), [terms]);
  const [isPasswordShown, setIsPasswordShown] = useState(false);
  const form = useForm<SignUp>({
    resolver: zodResolver(schema),
    defaultValues: {
      email: '',
      password: '',
      nickname: '',
      agreedTermsIds: [],
    },
  });
  const { errors } = form.formState;
  const lock = useInFlight();

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>회원가입</CardTitle>
        <CardDescription>
          이메일과 비밀번호로 새 계정을 만듭니다.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          method="post"
          noValidate
          onSubmit={lock.guard(form.handleSubmit(onSubmit))}
        >
          <FieldGroup>
            <Field data-invalid={!!errors.email}>
              <FieldLabel htmlFor="email">이메일</FieldLabel>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                aria-invalid={!!errors.email}
                aria-describedby={errors.email ? 'email-error' : undefined}
                {...form.register('email')}
              />
              <FieldError id="email-error" errors={[errors.email]} />
            </Field>
            <Field data-invalid={!!errors.password}>
              <FieldLabel htmlFor="password">비밀번호</FieldLabel>
              <div className="flex gap-2">
                <Input
                  id="password"
                  type={isPasswordShown ? 'text' : 'password'}
                  autoComplete="new-password"
                  aria-invalid={!!errors.password}
                  aria-describedby={
                    errors.password
                      ? 'password-hint password-error'
                      : 'password-hint'
                  }
                  {...form.register('password')}
                />
                <Button
                  type="button"
                  variant="outline"
                  className="text-foreground"
                  aria-label="입력한 값 표시"
                  aria-pressed={isPasswordShown}
                  onClick={() => setIsPasswordShown((shown) => !shown)}
                >
                  표시
                </Button>
              </div>
              <FieldDescription id="password-hint">
                {PASSWORD_MIN_LENGTH}자 이상 입력해 주세요. 여러 단어를 이어
                쓰면 기억하기 쉽습니다.
              </FieldDescription>
              <FieldError id="password-error" errors={[errors.password]} />
            </Field>
            <Field data-invalid={!!errors.nickname}>
              <FieldLabel htmlFor="nickname">닉네임</FieldLabel>
              <Input
                id="nickname"
                autoComplete="nickname"
                aria-invalid={!!errors.nickname}
                aria-describedby={
                  errors.nickname ? 'nickname-error' : undefined
                }
                {...form.register('nickname')}
              />
              <FieldError id="nickname-error" errors={[errors.nickname]} />
            </Field>
            {terms.length > 0 ? (
              <TermsAgreement terms={terms} control={form.control} />
            ) : null}
            {error ? <FieldError>{error}</FieldError> : null}
            <Field>
              <Button type="submit" loading={pending || lock.pending}>
                가입하기
              </Button>
            </Field>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}

export { SignUpForm, type SignUpFormProps };
