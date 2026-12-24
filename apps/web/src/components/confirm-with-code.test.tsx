import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { render } from '../../test/intl';
import { ConfirmWithCode } from './confirm-with-code';

describe('ConfirmWithCode', () => {
  it('confirms once when pressed twice before the change ends', async () => {
    const onConfirm = vi.fn(() => new Promise<void>(() => {}));
    render(
      <ConfirmWithCode
        open
        onOpenChange={() => {}}
        title="해제할까요?"
        description="설명"
        confirmLabel="해제"
        needsCode={false}
        onConfirm={onConfirm}
      />,
    );
    const confirm = await screen.findByRole('button', { name: '해제' });

    fireEvent.click(confirm);
    fireEvent.click(confirm);
    await waitFor(() => expect(confirm).toHaveAttribute('aria-busy', 'true'));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
