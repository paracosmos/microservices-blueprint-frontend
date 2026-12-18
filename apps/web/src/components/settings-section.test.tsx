import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import {
  SECTION,
  SettingsAccordion,
  SettingsSection,
} from './settings-section';

const page = () =>
  render(
    <SettingsAccordion>
      <SettingsSection value={SECTION.signIn} title="로그인 수단">
        <p>providers</p>
      </SettingsSection>
      <SettingsSection value={SECTION.twoStep} title="2단계 인증">
        <p>totp</p>
      </SettingsSection>
    </SettingsAccordion>,
  );

afterEach(() => globalThis.history.replaceState(null, '', '/'));

describe('SettingsAccordion', () => {
  it('starts closed and opens a section from its button', () => {
    page();
    const trigger = screen.getByRole('button', { name: '로그인 수단' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('providers')).toBeVisible();
  });

  it('opens the section the URL fragment names', () => {
    globalThis.history.replaceState(null, '', '/me#two-step');
    page();
    expect(screen.getByRole('button', { name: '2단계 인증' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(screen.getByRole('button', { name: '로그인 수단' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });
});
