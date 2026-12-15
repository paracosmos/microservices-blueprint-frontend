'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { Button } from '@blueprint/ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@blueprint/ui/components/card';

import {
  disablePush,
  enablePush,
  type PushStatus,
  pushStatus,
} from '@/lib/push';

const STATUS_KEY = ['push', 'status'] as const;

type Action = 'on' | 'off';

const DONE: Record<Action, string | null> = {
  on: null,
  off: '이 브라우저의 알림이 꺼져 있습니다.',
};

/** Turns comment notifications for this browser on and off. */
export function PushNotifications({
  vapidPublicKey,
}: {
  vapidPublicKey: string;
}) {
  const queryClient = useQueryClient();
  const status = useQuery({
    queryKey: STATUS_KEY,
    queryFn: pushStatus,
    staleTime: Infinity,
  });
  const action = useMutation({
    mutationFn: async (what: Action): Promise<PushStatus> => {
      if (what === 'on') {
        const permission = await enablePush(vapidPublicKey);
        if (permission === 'denied') return 'blocked';
        return permission === 'granted' ? 'on' : 'off';
      }
      await disablePush();
      return 'off';
    },
    onSuccess: (next) => queryClient.setQueryData(STATUS_KEY, next),
  });

  const message = action.isError
    ? '문제가 발생했습니다. 다시 시도해 주세요.'
    : action.isSuccess
      ? DONE[action.variables]
      : null;
  const busy = action.isPending;

  return (
    <Card>
      <CardHeader>
        <CardTitle>알림</CardTitle>
        <CardDescription>
          내 글에 댓글이 달리면 브라우저 알림을 받습니다.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {status.data === 'unsupported' ? (
          <p className="text-sm text-muted-foreground">
            이 브라우저는 푸시 알림을 받을 수 없습니다.
          </p>
        ) : null}
        {status.data === 'blocked' ? (
          <p className="text-sm text-muted-foreground">
            알림이 차단되어 있습니다. 브라우저 설정에서 이 사이트의 알림을
            허용한 뒤 페이지를 새로고침해 주세요.
          </p>
        ) : null}
        {status.data === 'off' || status.isError ? (
          <Button
            onClick={() => action.mutate('on')}
            disabled={busy}
            className="self-start"
          >
            알림 켜기
          </Button>
        ) : null}
        {status.data === 'on' ? (
          <p className="text-sm text-muted-foreground">
            이 브라우저의 알림이 켜져 있습니다.
          </p>
        ) : null}
        {status.data === 'on' ? (
          <Button
            variant="outline"
            className="self-start"
            onClick={() => action.mutate('off')}
            disabled={busy}
          >
            알림 끄기
          </Button>
        ) : null}
        {message ? (
          <p role="status" className="text-sm text-muted-foreground">
            {message}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
