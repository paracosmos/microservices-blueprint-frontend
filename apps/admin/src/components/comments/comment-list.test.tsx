import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';

import { done, pageOf, renderScreen, stubBackend } from '../../../test/backend';
import { visit } from '../../../test/navigation';
import { CommentList } from './comment-list';

const comment = {
  id: 'c1',
  postId: 'p1',
  authorId: 'u-kim',
  authorNickname: 'kim',
  body: 'First',
  createdAt: 0,
  deletedAt: null,
};

it('deletes a comment; a deleted one has no button', async () => {
  visit('/comments?postId=p1');
  const backend = stubBackend({
    'GET /comments': () =>
      pageOf([comment, { ...comment, id: 'c2', body: 'Gone', deletedAt: 1 }]),
    'DELETE /comments/c1': done,
  });
  renderScreen(<CommentList />);
  const button = await screen.findByRole('button', { name: '삭제: First' });
  expect(
    screen.queryByRole('button', { name: '삭제: Gone' }),
  ).not.toBeInTheDocument();
  expect(screen.getAllByRole('link', { name: '글 보기' })[0]).toHaveAttribute(
    'href',
    '/posts/p1',
  );
  expect(backend.calls[0]?.search).toContain('postId=p1');

  await userEvent.click(button);
  const dialog = within(await screen.findByRole('alertdialog'));
  await userEvent.click(dialog.getByRole('button', { name: '삭제' }));
  await waitFor(() => expect(backend.of('GET /comments')).toHaveLength(2));
});
