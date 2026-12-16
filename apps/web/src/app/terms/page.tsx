import type { Metadata } from 'next';
import Link from 'next/link';

import { LegalDocument } from '@/components/legal-document';
import { LEGAL, PRIVACY_PATH } from '@/lib/legal';

export const metadata: Metadata = { title: '이용약관 | Blueprint' };

export default function TermsPage() {
  return (
    <LegalDocument title="이용약관">
      <section>
        <h2>1. 목적</h2>
        <p>
          이 약관은 {LEGAL.operator}(이하 &quot;운영자&quot;)가 제공하는{' '}
          {LEGAL.serviceName}(이하 &quot;서비스&quot;)의 이용 조건을 정합니다.
          서비스는 마이크로서비스 구조를 배우기 위한 공개 교육용 예제이며 무료로
          제공됩니다.
        </p>
      </section>

      <section>
        <h2>2. 계정</h2>
        <ul>
          <li>
            이용자는 자기 이메일 또는 Google·GitHub 계정으로 가입할 수 있습니다.
          </li>
          <li>계정 정보와 비밀번호, 인증 앱은 이용자가 관리합니다.</li>
          <li>이용자는 언제든지 탈퇴를 요청할 수 있습니다.</li>
        </ul>
      </section>

      <section>
        <h2>3. 게시물</h2>
        <ul>
          <li>게시물의 권리와 책임은 작성한 이용자에게 있습니다.</li>
          <li>
            법령을 어기거나 다른 사람의 권리를 침해하는 게시물, 스팸, 악성
            코드는 올릴 수 없으며 운영자가 삭제할 수 있습니다.
          </li>
        </ul>
      </section>

      <section>
        <h2>4. 금지 행위</h2>
        <ul>
          <li>다른 사람의 계정을 쓰거나 정보를 도용하는 행위</li>
          <li>서비스에 과도한 요청을 보내거나 보안을 우회하는 행위</li>
        </ul>
        <p>운영자는 이런 행위를 한 계정의 이용을 제한할 수 있습니다.</p>
      </section>

      <section>
        <h2>5. 서비스의 변경과 중단</h2>
        <p>
          서비스는 교육용 예제이므로 기능, 데이터, 제공 여부가 예고 없이
          바뀌거나 중단될 수 있습니다. 중요한 데이터를 서비스에만 보관하지
          마십시오.
        </p>
      </section>

      <section>
        <h2>6. 책임의 한계</h2>
        <p>
          서비스는 있는 그대로 무료로 제공되며, 운영자는 법령이 허용하는
          범위에서 서비스 이용으로 생긴 손해에 책임지지 않습니다.
        </p>
      </section>

      <section>
        <h2>7. 개인정보</h2>
        <p>
          개인정보 처리는{' '}
          <Link href={PRIVACY_PATH} className="underline">
            개인정보처리방침
          </Link>
          을 따릅니다.
        </p>
      </section>

      <section>
        <h2>8. 문의와 약관 변경</h2>
        <p>
          문의:{' '}
          <a href={LEGAL.contactUrl} className="underline">
            {LEGAL.contactUrl}
          </a>
          . 약관을 바꾸면 시행일을 고치고 이 페이지에 알립니다.
        </p>
      </section>
    </LegalDocument>
  );
}
