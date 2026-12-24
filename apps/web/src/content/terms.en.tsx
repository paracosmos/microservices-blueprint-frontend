import Link from 'next/link';

import { LEGAL, PRIVACY_PATH } from '@/lib/legal';

export const TermsEn = () => (
  <>
    <p>
      This is a translation for convenience. If it differs from the Korean
      original, the Korean original applies.
    </p>

    <section>
      <h2>1. Purpose</h2>
      <p>
        These terms set the conditions for using {LEGAL.serviceName} (&quot;the
        service&quot;). It is provided by: {LEGAL.operator.en} (&quot;the
        operator&quot;). The service is a public example for learning about
        microservices and is free of charge.
      </p>
    </section>

    <section>
      <h2>2. Accounts</h2>
      <ul>
        <li>
          You can sign up with your own email address or your Google or GitHub
          account.
        </li>
        <li>
          You are responsible for your account details, password and
          authenticator app.
        </li>
        <li>You can close your account at any time on request.</li>
      </ul>
    </section>

    <section>
      <h2>3. Posts</h2>
      <ul>
        <li>
          The rights to a post, and the responsibility for it, belong to the
          member who wrote it.
        </li>
        <li>
          You may not post anything that breaks the law or infringes the rights
          of others, spam or malicious code. The operator may delete such posts.
        </li>
      </ul>
    </section>

    <section>
      <h2>4. Prohibited conduct</h2>
      <ul>
        <li>Using another person&apos;s account or stealing their data</li>
        <li>
          Sending excessive requests to the service or bypassing its security
        </li>
      </ul>
      <p>The operator may restrict accounts that do so.</p>
    </section>

    <section>
      <h2>5. Changes to and end of the service</h2>
      <p>
        The service is an example for learning, so its features, data and
        availability may change or end without notice. Do not keep important
        data only in the service.
      </p>
    </section>

    <section>
      <h2>6. Limitation of liability</h2>
      <p>
        The service is provided free of charge and as is. To the extent the law
        allows, the operator is not liable for damage arising from its use.
      </p>
    </section>

    <section>
      <h2>7. Personal data</h2>
      <p>
        Personal data is handled according to the{' '}
        <Link href={PRIVACY_PATH} className="underline">
          privacy policy
        </Link>
        .
      </p>
    </section>

    <section>
      <h2>8. Contact and changes to these terms</h2>
      <p>
        Contact:{' '}
        <a href={LEGAL.contactUrl} className="underline">
          {LEGAL.contactUrl}
        </a>
        {'. '}
        When these terms change, we update the effective date and announce it on
        this page.
      </p>
    </section>
  </>
);
