'use client';

import { useState } from 'react';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@blueprint/ui/components/alert-dialog';
import {
  cleanCodeInput,
  isOneTimeCode,
  ONE_TIME_CODE_MAX_LENGTH,
} from '@blueprint/schema';
import { Input } from '@blueprint/ui/components/input';
import { Label } from '@blueprint/ui/components/label';

/** Where the two-step sign-in card sits on the account page. */
export const TWO_STEP_ANCHOR = 'two-step';

interface ConfirmWithCodeProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  /** The confirm button warns of a loss; off for changes that only replace something. */
  destructive?: boolean;
  /** The member has two-step sign-in on: the change needs a fresh code (step-up). */
  needsCode: boolean;
  /** Without two-step sign-in, point to where it is set up. */
  offerSetup?: boolean;
  pending?: boolean;
  error?: string | null;
  /** A returned promise keeps the confirm button locked until it settles. */
  onConfirm: (code?: string) => unknown;
}

/**
 * Confirms a sensitive change. With two-step sign-in on, the server checks a fresh one-time code
 * (OWASP Multifactor Authentication Cheat Sheet); otherwise the member only confirms.
 */
export function ConfirmWithCode({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  destructive = true,
  needsCode,
  offerSetup = false,
  pending = false,
  error,
  onConfirm,
}: ConfirmWithCodeProps) {
  const [code, setCode] = useState('');
  const ready = !needsCode || isOneTimeCode(code);

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setCode('');
        }
        onOpenChange(next);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>
            {description}
            {needsCode
              ? ' 인증 앱에 표시된 6자리 코드나 복구 코드를 입력해 주세요.'
              : null}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {needsCode ? (
          <div className="flex flex-col gap-2">
            <Label htmlFor="step-up-code">인증 코드</Label>
            <Input
              id="step-up-code"
              autoComplete="one-time-code"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={ONE_TIME_CODE_MAX_LENGTH}
              value={code}
              aria-invalid={!!error}
              onChange={(event) => setCode(cleanCodeInput(event.target.value))}
            />
          </div>
        ) : null}
        {!needsCode && offerSetup ? (
          <p className="text-sm text-muted-foreground">
            2단계 인증을 켜면 이런 변경에 휴대폰 인증 코드를 요구해 계정을
            보호합니다.{' '}
            <a
              href={`#${TWO_STEP_ANCHOR}`}
              className="underline underline-offset-3"
              onClick={() => onOpenChange(false)}
            >
              2단계 인증 설정하기
            </a>
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel>취소</AlertDialogCancel>
          <AlertDialogAction
            variant={destructive ? 'destructive' : 'default'}
            loading={pending}
            disabled={!ready}
            onClick={() => onConfirm(needsCode ? code.trim() : undefined)}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
