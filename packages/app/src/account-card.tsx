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
            계정 정보를 불러오지 못했습니다.
          </p>
        ) : null}
        {me.data ? (
          <p data-testid="nickname">{me.data.nickname} 님으로 로그인됨</p>
        ) : null}
      </CardContent>
    </Card>
  );
}
