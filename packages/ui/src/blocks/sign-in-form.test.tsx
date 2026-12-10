import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { SignInForm } from './sign-in-form';

describe('SignInForm', () => {
  it('shows validation errors and does not submit invalid input', async () => {
    const onSubmit = vi.fn();
    render(<SignInForm onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText('Email'), 'not-an-email');
    await userEvent.type(screen.getByLabelText('Password'), 'short');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(
      await screen.findByText('Enter a valid email address.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Password must be at least 8 characters.'),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits valid credentials', async () => {
    const onSubmit = vi.fn();
    render(<SignInForm onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText('Email'), 'kim@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'password123');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(onSubmit).toHaveBeenCalledWith(
      { email: 'kim@example.com', password: 'password123' },
      expect.anything(),
    );
  });

  it('shows the server error it is given', () => {
    render(<SignInForm onSubmit={vi.fn()} error="Wrong email or password." />);
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Wrong email or password.',
    );
  });
});
