import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { OneTimeCodeForm } from './one-time-code-form';

describe('OneTimeCodeForm', () => {
  it('keeps digits only and submits six of them', async () => {
    const onSubmit = vi.fn();
    render(<OneTimeCodeForm onSubmit={onSubmit} />);
    const verify = screen.getByRole('button', { name: '확인' });

    await userEvent.type(screen.getByLabelText('인증 코드'), '12a34');
    expect(verify).toBeDisabled();
    await userEvent.type(screen.getByLabelText('인증 코드'), '5678');
    expect(screen.getByLabelText('인증 코드')).toHaveValue('123456');
    await userEvent.click(verify);

    expect(onSubmit).toHaveBeenCalledWith('123456');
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
});
