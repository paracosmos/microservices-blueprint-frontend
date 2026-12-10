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

import { fetchMe } from '@/lib/api';

export function AccountCard() {
  const me = useQuery({ queryKey: ['users', 'me'], queryFn: fetchMe });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Signed in</CardTitle>
        <CardDescription>
          Loaded from the backend through the BFF.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {me.isPending ? <Skeleton className="h-5 w-40" /> : null}
        {me.isError ? (
          <p className="text-sm text-destructive">
            Could not load the account.
          </p>
        ) : null}
        {me.data ? <p data-testid="nickname">{me.data.nickname}</p> : null}
      </CardContent>
    </Card>
  );
}
