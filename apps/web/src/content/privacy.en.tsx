import { LEGAL } from '@/lib/legal';

export const PrivacyEn = () => (
  <>
    <p>
      This is a translation for convenience. If it differs from the Korean
      original, the Korean original applies.
    </p>
    <p>
      {LEGAL.operator.en} (&quot;the operator&quot;) runs {LEGAL.serviceName}{' '}
      (&quot;the service&quot;) and handles personal data as described below.
      The service is a public example for learning about microservices. It has
      no paid features and no advertising.
    </p>

    <section>
      <h2>1. Personal data we handle</h2>
      <ul>
        <li>
          Account: email address, nickname, mail and notification language and
          password (stored only as a hash that cannot be reversed)
        </li>
        <li>
          Google or GitHub sign-in: the account identifier, the verified email
          address and the address of the profile photo the provider gives us. We
          do not store your name or the provider&apos;s access token.
        </li>
        <li>
          If you upload a profile photo: that photo. Details such as where it
          was taken are removed before it is stored.
        </li>
        <li>
          Two-step sign-in: the authenticator secret (stored encrypted) and the
          recovery codes (stored as hashes)
        </li>
        <li>
          If you turn on browser notifications: the push subscription your
          browser creates
        </li>
        <li>
          Your posts, comments and attached images, and the history of your
          consent to the terms
        </li>
        <li>Access logs: IP address, time and path of requests, error logs</li>
      </ul>
    </section>

    <section>
      <h2>2. Purposes</h2>
      <ul>
        <li>
          Identifying members, signing in, connecting and protecting accounts
        </li>
        <li>
          Providing posts and comments on the board, showing their authors and
          sending notifications
        </li>
        <li>
          Showing your profile photo on your account page and beside your posts
          and comments, where anyone who reads them can see it
        </li>
        <li>
          Preventing abuse (such as limiting the number of requests) and
          analyzing failures
        </li>
      </ul>
      <p>
        Google user data is used only for signing in and showing your profile
        photo as described above. We do not use it for advertising or any other
        purpose, or sell it to third parties.
      </p>
    </section>

    <section>
      <h2>3. Retention and deletion</h2>
      <ul>
        <li>
          Member data is kept until you close your account. Personal data is
          destroyed after a 30-day grace period that follows the closing. You
          can delete an uploaded profile photo on your account page at any time.
        </li>
        <li>Sign-in sessions expire after 14 days at most.</li>
        <li>
          Access and error logs are deleted when the retention period of the
          analytics services ends.
        </li>
      </ul>
    </section>

    <section>
      <h2>4. Processors and transfers abroad</h2>
      <p>
        The service runs on the external services below. Personal data may be
        stored on, or pass through, their servers, including servers outside
        Korea.
      </p>
      <ul>
        <li>Vercel: web screens and sign-in relay</li>
        <li>Oracle Cloud (Osaka, Japan): backend servers</li>
        <li>Supabase (Seoul): database and image storage</li>
        <li>
          Redis Cloud, CloudAMQP: temporary data such as sessions, and internal
          messages
        </li>
        <li>
          Resend: sending service mail such as password resets (email address)
        </li>
        <li>
          Grafana Cloud, Sentry: access logs, performance metrics and error logs
        </li>
        <li>
          Google, GitHub: confirming who you are, if you choose to sign in with
          them, and serving the profile photo of that account (the browser of
          anyone who sees the photo loads it from the provider, which receives
          that person&apos;s IP address)
        </li>
      </ul>
    </section>

    <section>
      <h2>5. Cookies</h2>
      <p>
        We use cookies that are strictly necessary to keep you signed in and to
        protect the sign-in process. JavaScript cannot read them (httpOnly). If
        you pick a display language, a cookie that holds only that language
        (NEXT_LOCALE) is stored for up to one year. We use no advertising or
        tracking cookies. Settings such as the display theme are stored only in
        your browser.
      </p>
    </section>

    <section>
      <h2>6. Your rights</h2>
      <p>
        On your account page you can see your data and disconnect the ways you
        sign in. To ask for account closure, access, correction, erasure or
        restriction of processing, use the contact below.
      </p>
    </section>

    <section>
      <h2>7. Contact</h2>
      <p>
        Privacy questions:{' '}
        <a href={LEGAL.contactUrl} className="underline">
          {LEGAL.contactUrl}
        </a>
      </p>
    </section>

    <section>
      <h2>8. Changes</h2>
      <p>
        When this policy changes, we update the effective date and announce it
        on this page.
      </p>
    </section>
  </>
);
