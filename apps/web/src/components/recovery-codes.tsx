'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Button } from '@blueprint/ui/components/button';

interface RecoveryCodesProps {
  codes: string[];
  /** The member has kept the codes; they are not shown again. */
  onDone: () => void;
}

/** Shows new recovery codes once, so the member can keep them where the phone is not. */
export function RecoveryCodes({ codes, onDone }: RecoveryCodesProps) {
  const t = useTranslations('recoveryCodes');
  const [copied, setCopied] = useState(false);

  return (
    <section
      aria-labelledby="recovery-codes-title"
      className="flex flex-col gap-3 rounded-md border p-4"
    >
      <h3 id="recovery-codes-title" className="text-sm font-medium">
        {t('title')}
      </h3>
      <p className="text-sm text-muted-foreground">{t('description')}</p>
      <ul className="grid gap-1 font-mono text-sm sm:grid-cols-2">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            navigator.clipboard
              .writeText(codes.join('\n'))
              .then(() => setCopied(true))
              .catch(() => setCopied(false))
          }
        >
          {t(copied ? 'copied' : 'copy')}
        </Button>
        <Button type="button" onClick={onDone}>
          {t('done')}
        </Button>
      </div>
    </section>
  );
}
