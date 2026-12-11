import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { SocialSignIn } from './social-sign-in';

describe('SocialSignIn', () => {
  it('links each enabled provider to its start, carrying next', () => {
    render(<SocialSignIn providers={['google', 'github']} next="/posts/1" />);
    expect(
      screen.getByRole('link', { name: 'Continue with GitHub' }),
    ).toHaveAttribute('href', '/api/auth/oauth/github/start?next=%2Fposts%2F1');
    expect(
      screen.getByRole('link', { name: 'Continue with Google' }),
    ).toBeInTheDocument();
  });

  it('shows why the last attempt failed, and nothing when there is nothing to show', () => {
    const { container, rerender } = render(
      <SocialSignIn providers={[]} next="/" />,
    );
    expect(container).toBeEmptyDOMElement();
    rerender(<SocialSignIn providers={[]} next="/" error="oauth" />);
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Social sign-in did not complete',
    );
    rerender(<SocialSignIn providers={[]} next="/" error="account_exists" />);
    expect(screen.getByRole('alert')).toHaveTextContent(
      'An account with this email already exists',
    );
    rerender(<SocialSignIn providers={[]} next="/" error="other" />);
    expect(container).toBeEmptyDOMElement();
  });

  it('asks for the password of the account a provider is waiting to join', () => {
    const { container, rerender } = render(
      <SocialSignIn providers={[]} next="/" link="google" />,
    );
    expect(screen.getByRole('status')).toHaveTextContent(
      'Sign in with its password above to connect Google',
    );
    rerender(<SocialSignIn providers={[]} next="/" link="apple" />);
    expect(container).toBeEmptyDOMElement();
  });
});
