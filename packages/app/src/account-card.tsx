'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import type * as React from 'react';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@blueprint/ui/components/card';
import { Skeleton } from '@blueprint/ui/components/skeleton';

import { fetchMe, ME_KEY } from './api';

/** The signed-in member as the backend sees it, loaded through the BFF. */
export function AccountCard({
  title,
  description,
  children,
}: Readonly<{
  title: string;
  description: string;
  /** More about the member, under the name. */
  children?: React.ReactNode;
}>) {
  const t = useTranslations('account');
  const me = useQuery({ queryKey: ME_KEY, queryFn: fetchMe });

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {me.isPending ? <Skeleton className="h-5 w-40" /> : null}
        {me.isError ? (
          <p className="text-sm text-destructive">{t('loadFailed')}</p>
        ) : null}
        {me.data ? (
          <p data-testid="nickname">
            {t('signedInAs', { nickname: me.data.nickname })}
          </p>
        ) : null}
        {children}
      </CardContent>
    </Card>
  );
}
