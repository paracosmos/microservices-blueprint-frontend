'use client';

import { useState } from 'react';

import { Button } from '@blueprint/ui/components/button';

interface RecoveryCodesProps {
  codes: string[];
  /** The member has kept the codes; they are not shown again. */
  onDone: () => void;
}

/** Shows new recovery codes once, so the member can keep them where the phone is not. */
export function RecoveryCodes({ codes, onDone }: RecoveryCodesProps) {
  const [copied, setCopied] = useState(false);

  return (
    <section
      aria-labelledby="recovery-codes-title"
      className="flex flex-col gap-3 rounded-md border p-4"
    >
      <h3 id="recovery-codes-title" className="text-sm font-medium">
        복구 코드
      </h3>
      <p className="text-sm text-muted-foreground">
        휴대폰을 쓸 수 없을 때 인증 앱 코드 대신 입력합니다. 각 코드는 한 번만
        쓸 수 있고, 이 화면을 닫으면 다시 볼 수 없습니다. 비밀번호 관리자처럼
        안전한 곳에 보관해 주세요.
      </p>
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
          {copied ? '복사했습니다' : '복사'}
        </Button>
        <Button type="button" onClick={onDone}>
          보관했습니다
        </Button>
      </div>
    </section>
  );
}
