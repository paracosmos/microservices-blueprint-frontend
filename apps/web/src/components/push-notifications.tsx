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
  sendTestPush,
} from '@/lib/push';

const STATUS_KEY = ['push', 'status'] as const;

type Action = 'on' | 'off' | 'test';

const DONE: Record<Action, string | null> = {
  on: null,
  off: 'Notifications are off for this browser.',
  test: 'Test notification sent.',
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
      if (what === 'off') {
        await disablePush();
        return 'off';
      }
      await sendTestPush();
      return 'on';
    },
    onSuccess: (next) => queryClient.setQueryData(STATUS_KEY, next),
  });

  const message = action.isError
    ? 'Something went wrong. Try again.'
    : action.isSuccess
      ? DONE[action.variables]
      : null;
  const busy = action.isPending;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Notifications</CardTitle>
        <CardDescription>
          Get a browser notification when someone comments on your post.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {status.data === 'unsupported' ? (
          <p className="text-sm text-muted-foreground">
            This browser cannot receive push notifications.
          </p>
        ) : null}
        {status.data === 'blocked' ? (
          <p className="text-sm text-muted-foreground">
            Notifications are blocked. Allow them for this site in the browser
            settings, then reload the page.
          </p>
        ) : null}
        {status.data === 'off' || status.isError ? (
          <Button
            onClick={() => action.mutate('on')}
            disabled={busy}
            className="self-start"
          >
            Turn on notifications
          </Button>
        ) : null}
        {status.data === 'on' ? (
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => action.mutate('test')}
              disabled={busy}
            >
              Send a test
            </Button>
            <Button
              variant="outline"
              onClick={() => action.mutate('off')}
              disabled={busy}
            >
              Turn off
            </Button>
          </div>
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
