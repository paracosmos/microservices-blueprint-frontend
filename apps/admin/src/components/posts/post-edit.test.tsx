import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';

import { boardKeys } from '@blueprint/app/board-api';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import {
  done,
  refused,
  renderScreen,
  stubBackend,
} from '../../../test/backend';
import { render } from '../../../test/intl';
import { router } from '../../../test/navigation';
import { adminKeys } from '@/lib/admin-api';
import { PostEdit } from './post-edit';

const post = {
  id: 'p1',
  authorId: 'u-kim',
  authorNickname: 'kim',
  title: 'Now',
  content: '| a |\n| --- |\n| b |',
  createdAt: 0,
  hiddenAt: 1,
  deletedAt: null as number | null,
};

const title = () => screen.findByRole('textbox', { name: '제목' });
const save = () => screen.getByRole('button', { name: '저장' });

it('saves a new title with the content as it was, and refreshes the rest', async () => {
  const backend = stubBackend({
    'GET /posts/p1': () => Response.json(post),
    'PUT /posts/p1': done,
  });
  const queryClient = new QueryClient();
  const stale = [boardKeys.lists(), adminKeys.post('p1')];
  stale.forEach((key) => queryClient.setQueryData(key, {}));
  queryClient.setQueryData(adminKeys.postEdit('p1'), { ...post, title: 'Old' });
  render(
    <QueryClientProvider client={queryClient}>
      <PostEdit id="p1" />
    </QueryClientProvider>,
  );
  expect(await title()).toHaveValue('Now');
  await userEvent.clear(await title());
  await userEvent.type(await title(), 'New');
  await userEvent.click(save());
  await waitFor(() => expect(router.push).toHaveBeenCalledWith('/posts/p1'));
  expect(backend.of('PUT /posts/p1').map(({ body }) => body)).toEqual([
    { title: 'New', content: post.content },
  ]);
  stale.forEach((key) =>
    expect(queryClient.getQueryState(key)?.isInvalidated).toBe(true),
  );
});

it.each([
  [404, '대상이 없습니다. 목록을 새로 고치세요.'],
  [403, '관리자 권한이 없거나 해제되었습니다.'],
  [500, '처리됐는지 확인할 수 없습니다. 목록을 확인하세요.'],
])('keeps the text when saving answers %i', async (status, message) => {
  stubBackend({
    'GET /posts/p1': () => Response.json(post),
    'PUT /posts/p1': () => refused(status),
  });
  renderScreen(<PostEdit id="p1" />);
  await userEvent.type(await title(), '!');
  await userEvent.click(save());
  expect(await screen.findByText(message)).toBeVisible();
  expect(await title()).toHaveValue('Now!');
  expect(router.push).not.toHaveBeenCalled();
});

it.each([
  [
    'a deleted post',
    () => Response.json({ ...post, deletedAt: 2 }),
    '삭제된 글은 수정할 수 없습니다.',
  ],
  ['a missing post', () => refused(404), '존재하지 않는 게시글입니다.'],
  [
    'a refused read',
    () => refused(403),
    '관리자 권한이 없거나 해제되었습니다.',
  ],
])('opens no form for %s', async (_name, read, message) => {
  stubBackend({ 'GET /posts/p1': read });
  renderScreen(<PostEdit id="p1" />);
  expect(await screen.findByRole('alert')).toHaveTextContent(message);
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
});

it('waits for a retried read before it says anything about the post', async () => {
  let answer = (_: Response) => {};
  let reads = 0;
  stubBackend({
    'GET /posts/p1': () => {
      reads += 1;
      return reads === 1
        ? refused(503)
        : new Promise<Response>((resolve) => (answer = resolve));
    },
  });
  renderScreen(<PostEdit id="p1" />);
  await userEvent.click(
    await screen.findByRole('button', { name: '다시 시도' }),
  );
  await waitFor(() => expect(reads).toBe(2));
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  answer(Response.json(post));
  expect(await title()).toHaveValue('Now');
});
