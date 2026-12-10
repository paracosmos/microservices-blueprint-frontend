'use client';

import { useQuery } from '@tanstack/react-query';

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
          <p className="text-sm text-destructive">
            Could not load the account.
          </p>
        ) : null}
        {me.data ? (
          <p data-testid="nickname">Signed in as {me.data.nickname}</p>
        ) : null}
      </CardContent>
    </Card>
  );
}
