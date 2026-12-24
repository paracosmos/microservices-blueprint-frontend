import { boardKeys } from '@blueprint/app/board-api';
import {
  focusManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { render } from '../../../test/intl';
import { EditPost } from './edit-post';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

const post = {
  id: 'p1',
  authorId: 'u-kim',
  title: 'Now',
  content: '| a |\n| --- |\n| b |',
  createdAt: 0,
  likeCount: 2,
};

const open = ({
  read = () => Response.json(post),
  save = () => Response.json(post),
  cached,
}: {
  read?: () => Response;
  save?: () => Response | Promise<Response>;
  cached?: typeof post;
} = {}) => {
  const saved = vi.fn();
  vi.stubGlobal('fetch', async (_url: string, init?: RequestInit) => {
    if (init?.method === 'PUT') {
      saved(JSON.parse(String(init.body)));
      return save();
    }
    return read();
  });
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 60_000 } },
  });
  if (cached) {
    queryClient.setQueryData(boardKeys.edit('p1'), cached);
  }
  render(
    <QueryClientProvider client={queryClient}>
      <EditPost id="p1" viewerId="u-kim" />
    </QueryClientProvider>,
  );
  return { saved, queryClient };
};

const title = () => screen.findByRole('textbox', { name: '제목' });
const submit = () => screen.getByRole('button', { name: '저장' });

beforeEach(() => push.mockClear());
afterEach(() => vi.unstubAllGlobals());

describe('editing a post', () => {
  it('sends the content as it was when only the title changed', async () => {
    const changed = { ...post, title: 'New' };
    const { saved, queryClient } = open({
      save: () => Response.json(changed),
    });
    fireEvent.change(await title(), { target: { value: 'New' } });
    fireEvent.click(submit());
    fireEvent.click(submit());
    await waitFor(() => expect(push).toHaveBeenCalledWith('/posts/p1'));
    expect(saved).toHaveBeenCalledExactlyOnceWith({
      title: 'New',
      content: post.content,
    });
    expect(queryClient.getQueryData(boardKeys.post('p1'))).toEqual(changed);
  });

  it('starts from the text the backend has, not a cached one', async () => {
    open({ cached: { ...post, title: 'Old' } });
    expect(await title()).toHaveValue('Now');
  });

  it('opens no form when reading fails, even with a cached post', async () => {
    open({ cached: post, read: () => new Response(null, { status: 500 }) });
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '게시글을 불러오지 못했습니다.',
    );
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it.each([
    [
      'someone else wrote it',
      () => Response.json({ ...post, authorId: 'u-lee' }),
      '작성자만 수정할 수 있습니다.',
    ],
    [
      'it is gone',
      () => new Response(null, { status: 404 }),
      '존재하지 않는 게시글입니다.',
    ],
  ])('opens no form when %s', async (_name, read, message) => {
    open({ read });
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it.each([
    [403, '이 게시글을 수정할 수 없습니다.'],
    [404, '존재하지 않는 게시글입니다.'],
    [503, '게시글을 수정하지 못했습니다. 다시 시도해 주세요.'],
  ])('keeps the text when saving answers %i', async (status, message) => {
    open({ save: () => new Response(null, { status }) });
    fireEvent.change(await title(), { target: { value: 'New' } });
    fireEvent.click(submit());
    expect(await screen.findByText(message)).toBeVisible();
    expect(await title()).toHaveValue('New');
    expect(push).not.toHaveBeenCalled();
  });

  it('ignores what the page of the post does to its own copy', async () => {
    const { queryClient } = open();
    queryClient.setQueryData(boardKeys.post('p1'), { ...post, title: 'Old' });
    expect(await title()).toHaveValue('Now');
    fireEvent.change(await title(), { target: { value: 'Typed' } });
    vi.stubGlobal('fetch', async () => new Response(null, { status: 500 }));
    await act(() =>
      queryClient.invalidateQueries({ queryKey: boardKeys.post('p1') }),
    );
    expect(await title()).toHaveValue('Typed');
  });

  it('keeps the typed text when the window gets the focus back', async () => {
    open();
    fireEvent.change(await title(), { target: { value: 'Typed' } });
    const read = vi.fn(async () => new Response(null, { status: 500 }));
    vi.stubGlobal('fetch', read);
    await act(async () => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    focusManager.setFocused(undefined);
    expect(read).not.toHaveBeenCalled();
    expect(await title()).toHaveValue('Typed');
  });

  it('offers no way out while saving and refreshes the lists', async () => {
    let answer = (_: Response) => {};
    const { queryClient } = open({
      save: () => new Promise<Response>((resolve) => (answer = resolve)),
    });
    queryClient.setQueryData(boardKeys.lists(), []);
    await title();
    fireEvent.click(submit());
    await waitFor(() =>
      expect(screen.queryByRole('link', { name: '취소' })).toBeNull(),
    );
    answer(Response.json(post));
    await waitFor(() => expect(push).toHaveBeenCalled());
    expect(queryClient.getQueryState(boardKeys.lists())?.isInvalidated).toBe(
      true,
    );
  });

  it('goes back to the post on cancel', async () => {
    open();
    await title();
    expect(screen.getByRole('link', { name: '취소' })).toHaveAttribute(
      'href',
      '/posts/p1',
    );
  });
});
