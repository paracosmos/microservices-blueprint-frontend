import { renderCommon as render } from '@blueprint/i18n/testing';
import { act, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { OneTimeCodeForm } from './one-time-code-form';

describe('OneTimeCodeForm', () => {
  it('submits six digits from the app', async () => {
    const onSubmit = vi.fn();
    render(<OneTimeCodeForm onSubmit={onSubmit} />);
    const verify = screen.getByRole('button', { name: '확인' });

    await userEvent.type(screen.getByLabelText('인증 코드'), '12345');
    expect(verify).toBeDisabled();
    await userEvent.type(screen.getByLabelText('인증 코드'), '6');
    await userEvent.click(verify);

    expect(onSubmit).toHaveBeenCalledWith('123456');
  });

  it('takes a recovery code in place of the app code', async () => {
    const onSubmit = vi.fn();
    render(<OneTimeCodeForm onSubmit={onSubmit} />);

    await userEvent.type(
      screen.getByLabelText('인증 코드'),
      'abcd-efgh-jkmn-pqrs-tvwx-yz01!',
    );
    expect(screen.getByLabelText('인증 코드')).toHaveValue(
      'ABCD-EFGH-JKMN-PQRS-TVWX-YZ01',
    );
    await userEvent.click(screen.getByRole('button', { name: '확인' }));

    expect(onSubmit).toHaveBeenCalledWith('ABCD-EFGH-JKMN-PQRS-TVWX-YZ01');
  });

  it('shows the error and offers to start over', async () => {
    const onCancel = vi.fn();
    render(
      <OneTimeCodeForm
        onSubmit={vi.fn()}
        onCancel={onCancel}
        error="That code is wrong."
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('That code is wrong.');
    await userEvent.click(screen.getByRole('button', { name: '다시 로그인' }));
    expect(onCancel).toHaveBeenCalled();
  });

  it('sends a code once when submitted twice before the request ends', async () => {
    const onSubmit = vi.fn(() => new Promise<void>(() => {}));
    const { container } = render(<OneTimeCodeForm onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText('인증 코드'), '123456');
    const form = container.querySelector('form')!;

    act(() => {
      fireEvent.submit(form);
      fireEvent.submit(form);
    });
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: '확인' })).toHaveAttribute(
      'aria-busy',
      'true',
    );
  });
});
