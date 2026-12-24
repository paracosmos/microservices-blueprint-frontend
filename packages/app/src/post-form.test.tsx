import { renderCommon as render } from '@blueprint/i18n/testing';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { PostForm } from './post-form';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@blueprint/editor/post-editor', () => ({
  PostEditor: ({ onChange }: { onChange: (value: string) => void }) => (
    <textarea
      aria-label="content"
      onChange={(event) => onChange(event.target.value)}
    />
  ),
}));

afterEach(() => vi.unstubAllGlobals());

it('sends a failed post again under the same key and stays busy once it is saved', async () => {
  const saved = {
    id: 'p1',
    authorId: 'u',
    title: 't',
    content: 'c',
    createdAt: 0,
  };
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 500 }))
    .mockResolvedValueOnce(Response.json(saved, { status: 201 }));
  vi.stubGlobal('fetch', fetchMock);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PostForm basePath="/posts" />
    </QueryClientProvider>,
  );
  fireEvent.change(screen.getByRole('textbox', { name: '제목' }), {
    target: { value: 't' },
  });
  fireEvent.change(screen.getByRole('textbox', { name: 'content' }), {
    target: { value: 'c' },
  });
  const submit = screen.getByRole('button', { name: '등록' });

  fireEvent.click(submit);
  expect(await screen.findByRole('alert')).toBeVisible();
  expect(push).not.toHaveBeenCalled();
  fireEvent.click(submit);
  await waitFor(() => expect(push).toHaveBeenCalledWith('/posts/p1'));

  const keys = fetchMock.mock.calls.map(([, init]) =>
    new Headers(init.headers).get('idempotency-key'),
  );
  expect(keys[0]).toBeTruthy();
  expect(keys).toEqual([keys[0], keys[0]]);
  expect(submit).toHaveAttribute('aria-busy', 'true');
});
