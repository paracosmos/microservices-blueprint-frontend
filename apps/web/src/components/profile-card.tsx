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

export function ProfileCard({ subject }: { subject: string }) {
  const me = useQuery({ queryKey: ['users', 'me'], queryFn: fetchMe });

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>Your account</CardTitle>
        <CardDescription>Member id {subject}</CardDescription>
      </CardHeader>
      <CardContent>
        {me.isPending ? <Skeleton className="h-5 w-40" /> : null}
        {me.isError ? (
          <p className="text-sm text-destructive">
            Could not load your profile.
          </p>
        ) : null}
        {me.data ? (
          <p data-testid="nickname">Signed in as {me.data.nickname}</p>
        ) : null}
      </CardContent>
    </Card>
  );
}
