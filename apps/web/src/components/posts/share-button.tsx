'use client';

import { Share2Icon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Button } from '@blueprint/ui/components/button';

type Outcome = 'shared' | 'dismissed' | 'copied' | 'failed';

/** Opens the device's share sheet; undefined when there is none or it refuses. */
const shareNatively = async (data: ShareData): Promise<Outcome | undefined> => {
  if (!navigator.share || navigator.canShare?.(data) === false) {
    return undefined;
  }
  try {
    await navigator.share(data);
    return 'shared';
  } catch (error) {
    return error instanceof DOMException && error.name === 'AbortError'
      ? 'dismissed'
      : undefined;
  }
};

const copy = async (text: string): Promise<Outcome> => {
  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'failed';
  }
};

interface ShareButtonProps {
  title: string;
}

/** Shares the address of this page, or copies it where the device has no share sheet. */
export const ShareButton = ({ title }: ShareButtonProps) => {
  const t = useTranslations('postDetail.share');
  const [outcome, setOutcome] = useState<Outcome>();

  const share = async () => {
    setOutcome(undefined);
    const url = `${location.origin}${location.pathname}`;
    setOutcome((await shareNatively({ title, url })) ?? (await copy(url)));
  };

  return (
    <div className="flex flex-col gap-2">
      <Button variant="outline" className="w-fit" onClick={share}>
        <Share2Icon data-icon="inline-start" aria-hidden />
        {t('button')}
      </Button>
      {outcome === 'copied' ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t('copied')}
        </p>
      ) : null}
      {outcome === 'failed' ? (
        <p role="alert" className="text-sm text-destructive">
          {t('failed')}
        </p>
      ) : null}
    </div>
  );
};
