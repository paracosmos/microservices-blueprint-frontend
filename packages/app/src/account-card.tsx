'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@blueprint/ui/components/card';
import { Skeleton } from '@blueprint/ui/components/skeleton';

import { fetchMe } from './api';

/** The signed-in member as the backend sees it, loaded through the BFF. */
export function AccountCard({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  const t = useTranslations('account');
  const me = useQuery({ queryKey: ['users', 'me'], queryFn: fetchMe });

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {me.isPending ? <Skeleton className="h-5 w-40" /> : null}
        {me.isError ? (
          <p className="text-sm text-destructive">{t('loadFailed')}</p>
        ) : null}
        {me.data ? (
          <p data-testid="nickname">
            {t('signedInAs', { nickname: me.data.nickname })}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
