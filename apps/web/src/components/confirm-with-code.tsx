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
  /** The member has two-step sign-in on: the change needs a fresh code (step-up). */
  needsCode: boolean;
  /** Without two-step sign-in, point to where it is set up. */
  offerSetup?: boolean;
  pending?: boolean;
  error?: string | null;
  onConfirm: (code?: string) => void;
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
  needsCode,
  offerSetup = false,
  pending = false,
  error,
  onConfirm,
}: ConfirmWithCodeProps) {
  const [code, setCode] = useState('');
  const ready = !needsCode || /^\d{6}$/.test(code);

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
              ? ' Enter the 6-digit code from your authenticator app.'
              : null}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {needsCode ? (
          <div className="flex flex-col gap-2">
            <Label htmlFor="step-up-code">Code</Label>
            <Input
              id="step-up-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              aria-invalid={!!error}
              onChange={(event) =>
                setCode(event.target.value.replace(/\D/g, '').slice(0, 6))
              }
            />
          </div>
        ) : null}
        {!needsCode && offerSetup ? (
          <p className="text-sm text-muted-foreground">
            Protect changes like this with a code from your phone.{' '}
            <a
              href={`#${TWO_STEP_ANCHOR}`}
              className="underline underline-offset-3"
              onClick={() => onOpenChange(false)}
            >
              Set up two-step verification
            </a>
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={pending || !ready}
            onClick={() => onConfirm(needsCode ? code : undefined)}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
