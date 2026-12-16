import type { Metadata } from 'next';

import { LegalDocument } from '@/components/legal-document';
import { LEGAL } from '@/lib/legal';

export const metadata: Metadata = { title: '개인정보처리방침 | Blueprint' };

export default function PrivacyPage() {
  return (
    <LegalDocument title="개인정보처리방침">
      <p>
        {LEGAL.operator}(이하 &quot;운영자&quot;)는 {LEGAL.serviceName}(이하
        &quot;서비스&quot;)를 운영하면서 아래와 같이 개인정보를 처리합니다.
        서비스는 마이크로서비스 구조를 배우기 위한 공개 교육용 예제이며, 유료
        기능과 광고가 없습니다.
      </p>

      <section>
        <h2>1. 처리하는 개인정보</h2>
        <ul>
          <li>
            계정: 이메일 주소, 닉네임, 비밀번호(복원할 수 없는 해시로만 저장)
          </li>
          <li>
            Google·GitHub 로그인: 공급자가 주는 계정 식별자와 인증된 이메일
            주소. 이름, 프로필 사진, 공급자의 액세스 토큰은 저장하지 않습니다.
          </li>
          <li>
            2단계 인증: 인증 앱 비밀키(암호화해 저장)와 복구 코드(해시로 저장)
          </li>
          <li>브라우저 알림을 켠 경우: 브라우저가 만든 푸시 구독 정보</li>
          <li>작성한 글, 댓글, 첨부 이미지와 약관 동의 이력</li>
          <li>접속 기록: IP 주소, 요청 시각과 경로, 오류 기록</li>
        </ul>
      </section>

      <section>
        <h2>2. 이용 목적</h2>
        <ul>
          <li>회원 식별, 로그인, 계정 연결과 계정 보호</li>
          <li>게시판 글과 댓글 제공, 작성자 표시, 알림 전송</li>
          <li>부정 이용 방지(요청 횟수 제한 등)와 장애 분석</li>
        </ul>
        <p>
          Google 사용자 데이터는 위 목적의 로그인에만 쓰며, 광고나 다른 목적으로
          쓰거나 제3자에게 팔지 않습니다.
        </p>
      </section>

      <section>
        <h2>3. 보관 기간과 파기</h2>
        <ul>
          <li>
            회원 정보는 탈퇴할 때까지 보관합니다. 탈퇴하면 30일 유예 기간 뒤
            개인정보를 파기합니다.
          </li>
          <li>로그인 세션은 최대 14일 뒤 만료됩니다.</li>
          <li>
            접속 기록과 오류 기록은 분석 서비스의 보관 기간이 지나면 삭제됩니다.
          </li>
        </ul>
      </section>

      <section>
        <h2>4. 처리 위탁과 국외 이전</h2>
        <p>
          서비스는 아래 외부 서비스에서 실행되며, 개인정보가 각 서비스의
          서버(한국 외 지역 포함)에 저장되거나 그 서버를 거칠 수 있습니다.
        </p>
        <ul>
          <li>Vercel: 웹 화면과 로그인 중계</li>
          <li>Oracle Cloud(일본 오사카): 백엔드 서버</li>
          <li>Supabase(서울): 데이터베이스와 이미지 저장</li>
          <li>Redis Cloud, CloudAMQP: 세션 등 임시 데이터와 내부 메시지</li>
          <li>Resend: 비밀번호 재설정 등 안내 메일 발송(이메일 주소)</li>
          <li>Grafana Cloud, Sentry: 접속 기록, 성능 지표, 오류 기록</li>
          <li>Google, GitHub: 소셜 로그인을 고른 경우의 본인 확인</li>
        </ul>
      </section>

      <section>
        <h2>5. 쿠키</h2>
        <p>
          로그인 상태 유지와 로그인 과정 보호에만 꼭 필요한 쿠키를 씁니다.
          자바스크립트에서 읽을 수 없는(httpOnly) 쿠키이며, 광고나 추적용 쿠키는
          쓰지 않습니다. 화면 테마 같은 설정은 브라우저에만 저장됩니다.
        </p>
      </section>

      <section>
        <h2>6. 이용자의 권리</h2>
        <p>
          이용자는 내 계정 화면에서 자기 정보를 보고 연결된 로그인 수단을 해제할
          수 있습니다. 탈퇴, 열람, 정정, 삭제, 처리 정지를 요청하려면 아래
          연락처로 알려 주십시오.
        </p>
      </section>

      <section>
        <h2>7. 연락처</h2>
        <p>
          개인정보 관련 문의:{' '}
          <a href={LEGAL.contactUrl} className="underline">
            {LEGAL.contactUrl}
          </a>
        </p>
      </section>

      <section>
        <h2>8. 변경</h2>
        <p>이 방침을 바꾸면 시행일을 고치고 이 페이지에 알립니다.</p>
      </section>
    </LegalDocument>
  );
}
