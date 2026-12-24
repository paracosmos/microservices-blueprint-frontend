import { renderCommon as render } from '@blueprint/i18n/testing';
import { act, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { SignInForm } from './sign-in-form';

describe('SignInForm', () => {
  it('shows validation errors and does not submit invalid input', async () => {
    const onSubmit = vi.fn();
    render(<SignInForm onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText('이메일'), 'not-an-email');
    await userEvent.click(screen.getByRole('button', { name: '로그인' }));

    expect(
      await screen.findByText('올바른 이메일 주소를 입력해 주세요.'),
    ).toBeInTheDocument();
    expect(screen.getByText('비밀번호를 입력해 주세요.')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits valid credentials', async () => {
    const onSubmit = vi.fn();
    render(<SignInForm onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText('이메일'), 'kim@example.com');
    await userEvent.type(screen.getByLabelText('비밀번호'), 'password123');
    await userEvent.click(screen.getByRole('button', { name: '로그인' }));

    expect(onSubmit).toHaveBeenCalledWith(
      { email: 'kim@example.com', password: 'password123' },
      expect.anything(),
    );
  });

  it('keeps the values out of the address when sent before hydration', () => {
    const { container } = render(<SignInForm onSubmit={vi.fn()} />);
    expect(container.querySelector('form')).toHaveAttribute('method', 'post');
  });

  it('shows the password hint it is given', () => {
    render(
      <SignInForm onSubmit={vi.fn()} passwordHint={<a href="/help">도움</a>} />,
    );
    expect(screen.getByRole('link', { name: '도움' })).toBeInTheDocument();
  });

  it('shows the server error it is given', () => {
    render(
      <SignInForm
        onSubmit={vi.fn()}
        error="이메일 또는 비밀번호가 올바르지 않습니다."
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      '이메일 또는 비밀번호가 올바르지 않습니다.',
    );
  });

  it('sends once when submitted twice before the request ends', async () => {
    let finish!: () => void;
    const onSubmit = vi.fn(
      () => new Promise<void>((resolve) => (finish = resolve)),
    );
    const { container } = render(<SignInForm onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText('이메일'), 'kim@example.com');
    await userEvent.type(screen.getByLabelText('비밀번호'), 'password123');
    const form = container.querySelector('form')!;

    await act(async () => {
      fireEvent.submit(form);
      fireEvent.submit(form);
    });
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: '로그인' })).toHaveAttribute(
      'aria-busy',
      'true',
    );

    await act(async () => finish());
    expect(screen.getByRole('button', { name: '로그인' })).not.toHaveAttribute(
      'aria-busy',
    );
  });
});
