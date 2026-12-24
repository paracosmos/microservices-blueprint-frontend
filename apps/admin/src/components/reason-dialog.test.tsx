import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { render } from '../../test/intl';

vi.mock('@/lib/admin-api', () => ({ refreshAdmin: () => Promise.resolve() }));

const { ConfirmDialog } = await import('./reason-dialog');

const Harness = ({
  action,
  onDone,
}: {
  action: () => Promise<unknown>;
  onDone?: () => void;
}) => {
  const [open, setOpen] = useState(false);
  return (
    <QueryClientProvider client={new QueryClient()}>
      <button type="button" onClick={() => setOpen(true)}>
        열기
      </button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="바꿀까요?"
        description="설명"
        confirmLabel="바꾸기"
        action={action}
        onDone={onDone}
      />
    </QueryClientProvider>
  );
};

const changeOnce = async () => {
  await userEvent.click(screen.getByRole('button', { name: '열기' }));
  await userEvent.click(await screen.findByRole('button', { name: '바꾸기' }));
  await waitFor(() =>
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument(),
  );
  await userEvent.click(screen.getByRole('button', { name: '열기' }));
  return screen.findByRole('button', { name: '바꾸기' });
};

describe('ConfirmDialog', () => {
  it('sends once when confirmed twice before the change ends', async () => {
    const action = vi.fn(() => new Promise<void>(() => {}));
    render(<Harness action={action} />);
    await userEvent.click(screen.getByRole('button', { name: '열기' }));
    const confirm = await screen.findByRole('button', { name: '바꾸기' });

    fireEvent.click(confirm);
    fireEvent.click(confirm);
    await waitFor(() => expect(confirm).toHaveAttribute('aria-busy', 'true'));
    expect(action).toHaveBeenCalledTimes(1);
  });

  it('is ready again when reopened after a change that keeps the page', async () => {
    render(<Harness action={() => Promise.resolve()} />);
    expect(await changeOnce()).not.toHaveAttribute('aria-busy');
  });

  it('stays busy after a change that leaves the page', async () => {
    render(<Harness action={() => Promise.resolve()} onDone={() => {}} />);
    expect(await changeOnce()).toHaveAttribute('aria-busy', 'true');
  });
});
