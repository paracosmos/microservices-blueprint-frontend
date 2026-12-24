import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { render } from '../../test/intl';
import { SocialSignIn } from './social-sign-in';

describe('SocialSignIn', () => {
  it('links each enabled provider to its start, carrying next', () => {
    render(<SocialSignIn providers={['google', 'github']} next="/posts/1" />);
    expect(
      screen.getByRole('link', { name: 'GitHub로 계속하기' }),
    ).toHaveAttribute('href', '/api/auth/oauth/github/start?next=%2Fposts%2F1');
    expect(
      screen.getByRole('link', { name: 'Google로 계속하기' }),
    ).toBeInTheDocument();
  });

  it('shows why the last attempt failed, and nothing when there is nothing to show', () => {
    const { container, rerender } = render(
      <SocialSignIn providers={[]} next="/" />,
    );
    expect(container).toBeEmptyDOMElement();
    rerender(<SocialSignIn providers={[]} next="/" error="oauth" />);
    expect(screen.getByRole('alert')).toHaveTextContent(
      '소셜 로그인을 완료하지 못했습니다',
    );
    rerender(<SocialSignIn providers={[]} next="/" error="account_exists" />);
    expect(screen.getByRole('alert')).toHaveTextContent(
      '이 이메일로 가입된 계정이 있어',
    );
    rerender(<SocialSignIn providers={[]} next="/" error="suspended" />);
    expect(screen.getByRole('alert')).toHaveTextContent('정지된 계정입니다');
    rerender(<SocialSignIn providers={[]} next="/" error="other" />);
    expect(container).toBeEmptyDOMElement();
  });

  it('asks for the password of the account a provider is waiting to join', () => {
    const { container, rerender } = render(
      <SocialSignIn providers={[]} next="/" link="google" />,
    );
    expect(screen.getByRole('status')).toHaveTextContent(
      '비밀번호로 로그인하면 Google 계정이 연결되고',
    );
    rerender(<SocialSignIn providers={[]} next="/" link="apple" />);
    expect(container).toBeEmptyDOMElement();
  });
});
