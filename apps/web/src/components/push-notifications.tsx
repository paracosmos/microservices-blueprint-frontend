'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';

import { Button } from '@blueprint/ui/components/button';

import { SECTION, SettingsSection } from '@/components/settings-section';
import {
  disablePush,
  enablePush,
  type PushStatus,
  pushStatus,
} from '@/lib/push';

const STATUS_KEY = ['push', 'status'] as const;

type Action = 'on' | 'off';

/** Turns comment notifications for this browser on and off. */
export function PushNotifications({
  vapidPublicKey,
}: {
  vapidPublicKey: string;
}) {
  const t = useTranslations('push');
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

  const turnedOff = action.isSuccess && action.variables === 'off';
  const done = turnedOff ? t('isOff') : null;
  const message = action.isError ? t('failed') : done;

  return (
    <SettingsSection
      value={SECTION.notifications}
      title={t('title')}
      description={t('description')}
    >
      {status.data === 'unsupported' ? (
        <p className="text-sm text-muted-foreground">{t('unsupported')}</p>
      ) : null}
      {status.data === 'blocked' ? (
        <p className="text-sm text-muted-foreground">{t('blocked')}</p>
      ) : null}
      {status.data === 'off' || status.isError ? (
        <Button onClick={() => action.mutateAsync('on')} className="self-start">
          {t('turnOn')}
        </Button>
      ) : null}
      {status.data === 'on' ? (
        <p className="text-sm text-muted-foreground">{t('isOn')}</p>
      ) : null}
      {status.data === 'on' ? (
        <Button
          variant="outline"
          className="self-start"
          onClick={() => action.mutateAsync('off')}
        >
          {t('turnOff')}
        </Button>
      ) : null}
      {message ? (
        <p role="status" className="text-sm text-muted-foreground">
          {message}
        </p>
      ) : null}
    </SettingsSection>
  );
}
