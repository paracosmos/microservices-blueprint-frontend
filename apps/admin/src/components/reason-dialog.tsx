'use client';

import { isNotFound } from '@blueprint/app/api-error';
import { isReason, REASON_MAX } from '@blueprint/schema';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useId, useRef, useState, type ReactNode } from 'react';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@blueprint/ui/components/alert-dialog';
import { Button } from '@blueprint/ui/components/button';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from '@blueprint/ui/components/field';
import { Textarea } from '@blueprint/ui/components/textarea';

import { refreshAdmin } from '@/lib/admin-api';
import { changeErrorText } from '@/lib/admin-errors';

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger?: ReactNode;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  destructive?: boolean;
  /** Asks for the reason that goes to the audit log. */
  withReason?: boolean;
  /** What a missing target means here. */
  notFoundMessage?: string;
  /** Fields the change needs, between the description and the buttons. */
  children?: ReactNode;
  /** Whether those fields can be sent. */
  ready?: boolean;
  /** Makes the change; gets the reason, or empty text when none is asked. */
  action: (reason: string) => Promise<unknown>;
  onDone?: () => void;
}

/** Confirms a change, makes it and reads the administrators' lists again. */
export const ConfirmDialog = ({
  open,
  onOpenChange,
  trigger,
  title,
  description,
  confirmLabel,
  destructive = false,
  withReason = false,
  notFoundMessage,
  children,
  ready = true,
  action,
  onDone,
}: ConfirmDialogProps) => {
  const t = useTranslations();
  const id = useId();
  const queryClient = useQueryClient();
  const [reason, setReason] = useState('');
  const isDone = useRef(false);
  const change = useMutation({
    mutationFn: () => action(reason.trim()),
    onSuccess: () => {
      setReason('');
      isDone.current = true;
      onOpenChange(false);
      onDone?.();
      return refreshAdmin(queryClient);
    },
  });
  const move = (next: boolean) => {
    if (change.isPending) {
      return;
    }
    if (!next) {
      // Reading again earlier could take the row, and the message with it, away.
      if (change.isError) {
        void refreshAdmin(queryClient);
      }
      change.reset();
      setReason('');
    }
    onOpenChange(next);
  };
  const { key, values } = changeErrorText(change.error);
  const message =
    notFoundMessage && isNotFound(change.error)
      ? notFoundMessage
      : t(key, values);

  // A change replaces the button that opened this, so the focus goes to the heading.
  const nextFocus = () => {
    const heading = isDone.current
      ? document.querySelector<HTMLElement>('h1')
      : null;
    isDone.current = false;
    return heading ?? true;
  };

  return (
    <AlertDialog open={open} onOpenChange={move}>
      {trigger}
      <AlertDialogContent
        finalFocus={nextFocus}
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto"
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription render={<div />}>
            {description}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {children}
        {withReason && (
          <Field>
            <FieldLabel htmlFor={`${id}-reason`}>
              {t('fields.reason')}
            </FieldLabel>
            <Textarea
              id={`${id}-reason`}
              rows={3}
              value={reason}
              aria-describedby={`${id}-hint`}
              onChange={(event) => setReason(event.target.value)}
            />
            <FieldDescription id={`${id}-hint`}>
              {t('confirm.reasonHint', { max: REASON_MAX })}
            </FieldDescription>
          </Field>
        )}
        {change.isError && <FieldError>{message}</FieldError>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={change.isPending}>
            {t('confirm.cancel')}
          </AlertDialogCancel>
          <AlertDialogAction
            variant={destructive ? 'destructive' : 'default'}
            loading={change.isPending || (onDone != null && change.isSuccess)}
            disabled={!ready || (withReason && !isReason(reason))}
            onClick={() => change.mutateAsync()}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

type ActionButtonProps = Omit<
  ConfirmDialogProps,
  'open' | 'onOpenChange' | 'trigger' | 'confirmLabel'
> & {
  label: string;
  /** Tells buttons of the same label apart, as in a table. */
  accessibleLabel?: string;
};

/** A button that asks before it acts. */
export const ActionButton = ({
  label,
  accessibleLabel,
  ...dialog
}: ActionButtonProps) => {
  const [open, setOpen] = useState(false);
  return (
    <ConfirmDialog
      {...dialog}
      open={open}
      onOpenChange={setOpen}
      confirmLabel={label}
      trigger={
        <AlertDialogTrigger
          aria-label={accessibleLabel}
          render={
            <Button
              size="sm"
              variant={dialog.destructive ? 'destructive' : 'outline'}
            />
          }
        >
          {label}
        </AlertDialogTrigger>
      }
    />
  );
};

/** An action button whose reason goes to the audit log. */
export const ReasonButton = (props: Omit<ActionButtonProps, 'withReason'>) => (
  <ActionButton {...props} withReason />
);
