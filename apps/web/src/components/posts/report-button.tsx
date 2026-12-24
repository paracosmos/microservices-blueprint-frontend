'use client';

import { REPORT_REASONS, type ReportReason } from '@blueprint/schema';
import { useMutation } from '@tanstack/react-query';
import { FlagIcon } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';

import {
  isNotFound,
  isRateLimited,
  isUnavailable,
} from '@blueprint/app/api-error';
import { reportPost } from '@blueprint/app/board-api';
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
import { Button, buttonVariants } from '@blueprint/ui/components/button';
import { FieldError } from '@blueprint/ui/components/field';

/** The message key for a report that was not sent. */
const failureOf = (error: Error) => {
  if (isNotFound(error)) {
    return 'gone';
  }
  if (isUnavailable(error)) {
    return 'unavailable';
  }
  return isRateLimited(error) ? 'rateLimited' : 'failed';
};

interface ReportButtonProps {
  id: string;
  /** Where a visitor goes to sign in and come back; null for a member. */
  signInHref: string | null;
}

/** Reports a post for a reason the member picks. */
export const ReportButton = ({ id, signInHref }: ReportButtonProps) => {
  const t = useTranslations('postDetail');
  const name = useId();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>();
  const report = useMutation({
    mutationFn: (chosen: ReportReason) => reportPost(id, { reason: chosen }),
    onSuccess: () => setOpen(false),
  });
  const label = (
    <>
      <FlagIcon data-icon="inline-start" aria-hidden />
      {t('report.button')}
    </>
  );

  if (signInHref) {
    return (
      <Link
        href={signInHref}
        aria-label={t('report.signIn')}
        className={buttonVariants({ variant: 'outline', className: 'w-fit' })}
      >
        {label}
      </Link>
    );
  }
  const move = (next: boolean) => {
    if (report.isPending) {
      return;
    }
    if (next) {
      report.reset();
      setReason(undefined);
    }
    setOpen(next);
  };
  return (
    <div className="flex flex-col gap-2">
      <AlertDialog open={open} onOpenChange={move}>
        <AlertDialogTrigger
          disabled={report.isSuccess}
          render={
            <Button variant="outline" className="w-fit" focusableWhenDisabled />
          }
        >
          {label}
        </AlertDialogTrigger>
        <AlertDialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
          <AlertDialogHeader>
            <AlertDialogTitle>{t('report.title')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('report.description')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <fieldset className="flex flex-col gap-1" disabled={report.isPending}>
            <legend className="sr-only">{t('report.reason')}</legend>
            {REPORT_REASONS.map((value) => (
              <label key={value} className="flex items-center gap-2 py-1">
                <input
                  type="radio"
                  name={name}
                  value={value}
                  checked={reason === value}
                  onChange={() => setReason(value)}
                  className="accent-primary"
                />
                {t(`report.reasons.${value}`)}
              </label>
            ))}
          </fieldset>
          {report.isError ? (
            <FieldError>{t(`report.${failureOf(report.error)}`)}</FieldError>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={report.isPending}>
              {t('cancel')}
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={!reason}
              loading={report.isPending}
              onClick={() => reason && report.mutateAsync(reason)}
            >
              {t('report.submit')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {report.isSuccess ? (
        <output className="text-sm text-muted-foreground">
          {t('report.done')}
        </output>
      ) : null}
    </div>
  );
};
