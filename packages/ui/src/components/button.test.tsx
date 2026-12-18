import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Button } from './button';

const deferred = () => {
  let resolve!: () => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

describe('Button', () => {
  it('runs a request once when pressed twice before it re-renders', async () => {
    const request = deferred();
    const onClick = vi.fn(() => request.promise);
    render(<Button onClick={onClick}>저장</Button>);
    const button = screen.getByRole('button', { name: '저장' });

    fireEvent.click(button);
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);

    await act(async () => request.resolve());
    expect(button).not.toHaveAttribute('aria-busy');
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('shows a spinner, keeps its name and focus, and stays busy until the request settles', async () => {
    const request = deferred();
    const user = userEvent.setup();
    render(<Button onClick={() => request.promise}>저장</Button>);
    const button = screen.getByRole('button', { name: '저장' });

    await user.click(button);
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveFocus();
    expect(
      button.querySelector('[data-slot="button-spinner"]'),
    ).toBeInTheDocument();

    await act(async () => request.reject(new Error('fail')));
    expect(button).not.toHaveAttribute('aria-busy');
    expect(button).toBeEnabled();
  });

  it('ignores clicks and Enter while loading', async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();
    render(
      <Button loading onClick={onClick}>
        저장
      </Button>,
    );
    const button = screen.getByRole('button', { name: '저장' });

    await user.click(button);
    button.focus();
    await user.keyboard('{Enter}');
    expect(onClick).not.toHaveBeenCalled();
    expect(button).toHaveAttribute('aria-busy', 'true');
  });

  it('keeps a form from being submitted again by Enter in a field', async () => {
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
    const user = userEvent.setup();
    render(
      <form onSubmit={onSubmit}>
        <input aria-label="이름" />
        <Button type="submit" loading>
          제출
        </Button>
      </form>,
    );

    await user.type(screen.getByLabelText('이름'), '홍길동{Enter}');
    await user.click(screen.getByRole('button', { name: '제출' }));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('leaves a plain disabled button as it was', () => {
    render(<Button disabled>저장</Button>);
    const button = screen.getByRole('button', { name: '저장' });
    expect(button).toBeDisabled();
    expect(button).not.toHaveAttribute('aria-busy');
  });

  it('does not lock for a handler that returns nothing', () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>열기</Button>);
    const button = screen.getByRole('button', { name: '열기' });

    fireEvent.click(button);
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(2);
    expect(button).not.toHaveAttribute('aria-busy');
  });
});
