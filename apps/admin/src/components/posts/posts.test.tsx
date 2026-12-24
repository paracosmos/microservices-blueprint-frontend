import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it } from 'vitest';

import {
  done,
  pageOf,
  refused,
  renderScreen,
  stubBackend,
} from '../../../test/backend';
import { visit } from '../../../test/navigation';
import { AdminPostList } from './admin-post-list';
import { PostView } from './post-view';

const post = {
  id: 'p1',
  authorId: 'u-kim',
  authorNickname: 'kim',
  title: 'Hello',
  createdAt: 0,
  hiddenAt: null as number | null,
  deletedAt: null as number | null,
};

beforeEach(() => visit('/posts'));

it('asks for one status and author', async () => {
  visit('/posts?status=hidden&authorId=u-kim&q=hi');
  const backend = stubBackend({ 'GET /posts': () => pageOf([]) });
  renderScreen(<AdminPostList />);
  expect(await screen.findByText('표시할 항목이 없습니다.')).toBeVisible();
  const asked = new URLSearchParams(backend.calls[0]?.search);
  expect(Object.fromEntries(asked)).toEqual({
    page: '0',
    size: '20',
    sort: 'createdAt,desc',
    q: 'hi',
    status: 'hidden',
    authorId: 'u-kim',
  });
});

it('does not read the whole list for something that is no id', async () => {
  visit('/posts?authorId=kim@example.com');
  const backend = stubBackend({});
  renderScreen(<AdminPostList />);
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'id 형식이 아닙니다.',
  );
  expect(backend.calls).toEqual([]);
});

it('keeps an email typed as an id out of the address', async () => {
  const backend = stubBackend({ 'GET /posts': () => pageOf([]) });
  renderScreen(<AdminPostList />);
  await userEvent.type(
    screen.getByRole('textbox', { name: '작성자 id' }),
    'kim@example.com{Enter}',
  );
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'id 형식이 아닙니다.',
  );
  expect(window.location.search).toBe('');
  expect(backend.calls).toHaveLength(1);
});

it.each([
  ['visible', {}, ['숨김: Hello', '삭제: Hello'], 1],
  ['hidden', { hiddenAt: 1 }, ['숨김 해제: Hello', '삭제: Hello'], 1],
  ['deleted', { hiddenAt: 1, deletedAt: 2 }, [], 0],
])('offers what can be done: %s', async (_name, change, names, edits) => {
  stubBackend({ 'GET /posts': () => pageOf([{ ...post, ...change }]) });
  renderScreen(<AdminPostList />);
  const table = within(await screen.findByRole('table'));
  expect(
    table.queryAllByRole('button').map((b) => b.getAttribute('aria-label')),
  ).toEqual(names);
  expect(
    table
      .queryAllByRole('link', { name: '수정: Hello' })
      .map((link) => link.getAttribute('href')),
  ).toEqual(Array(edits).fill('/posts/p1/edit'));
});

it.each([
  ['visible', {}, ['숨김: Hello', '신고 기각: Hello', '삭제: Hello']],
  [
    'hidden',
    { hiddenAt: 1 },
    ['숨김 유지: Hello', '신고 기각: Hello', '삭제: Hello'],
  ],
])('offers to settle open reports: %s', async (_name, change, names) => {
  stubBackend({
    'GET /posts': () => pageOf([{ ...post, ...change, openReports: 3 }]),
  });
  renderScreen(<AdminPostList />);
  const table = within(await screen.findByRole('table'));
  expect(
    table.getAllByRole('button').map((b) => b.getAttribute('aria-label')),
  ).toEqual(names);
  expect(table.getByRole('cell', { name: '3' })).toBeVisible();
});

it('asks for reported posts only', async () => {
  visit('/posts?reported=true');
  const backend = stubBackend({ 'GET /posts': () => pageOf([]) });
  renderScreen(<AdminPostList />);
  expect(await screen.findByText('표시할 항목이 없습니다.')).toBeVisible();
  expect(new URLSearchParams(backend.calls[0]?.search).get('reported')).toBe(
    'true',
  );
  expect(screen.getByRole('combobox', { name: '신고' })).toHaveValue('true');
});

it.each([
  ['숨김 유지', 'POST /posts/p1/hide'],
  ['신고 기각', 'POST /posts/p1/reports/dismiss'],
])('settles the reports of a hidden post: %s', async (label, route) => {
  let open = [
    { reason: 'spam', count: 2 },
    { reason: 'newer', count: 1 },
  ];
  const backend = stubBackend({
    'GET /posts/p1': () =>
      Response.json({
        ...post,
        content: 'Body',
        hiddenAt: 1,
        openReports: open.length,
        reportReasons: open,
      }),
    [route]: () => {
      open = [];
      return done();
    },
  });
  renderScreen(<PostView id="p1" />);
  expect(await screen.findByText('스팸·광고: 2건')).toBeVisible();
  expect(screen.getByText('newer: 1건')).toBeVisible();
  await userEvent.click(
    screen.getByRole('button', { name: `${label}: Hello` }),
  );
  const dialog = within(await screen.findByRole('alertdialog'));
  await userEvent.type(dialog.getByLabelText('사유'), 'checked');
  await userEvent.click(dialog.getByRole('button', { name: label }));
  await waitFor(() =>
    expect(screen.queryByText('처리할 신고')).not.toBeInTheDocument(),
  );
  expect(backend.of(route)[0]?.body).toEqual({ reason: 'checked' });
});

it('hides a post with a reason and reads the list again', async () => {
  let shown = post;
  const backend = stubBackend({
    'GET /posts': () => pageOf([shown]),
    'POST /posts/p1/hide': () => {
      shown = { ...post, hiddenAt: 1 };
      return done();
    },
  });
  renderScreen(<AdminPostList />);
  await userEvent.click(
    await screen.findByRole('button', { name: '숨김: Hello' }),
  );
  const dialog = within(await screen.findByRole('alertdialog'));
  await userEvent.type(dialog.getByLabelText('사유'), 'spam');
  await userEvent.click(dialog.getByRole('button', { name: '숨김' }));
  expect(
    await screen.findByRole('button', { name: '숨김 해제: Hello' }),
  ).toBeInTheDocument();
  expect(backend.of('POST /posts/p1/hide')[0]?.body).toEqual({
    reason: 'spam',
  });
});

it('deletes a post without asking for a reason', async () => {
  const backend = stubBackend({
    'GET /posts/p1': () => Response.json({ ...post, content: 'Body' }),
    'DELETE /posts/p1': done,
  });
  renderScreen(<PostView id="p1" />);
  expect(await screen.findByRole('heading', { name: 'Hello' })).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: '삭제: Hello' }));
  const dialog = within(await screen.findByRole('alertdialog'));
  expect(dialog.queryByLabelText('사유')).not.toBeInTheDocument();
  await userEvent.click(dialog.getByRole('button', { name: '삭제' }));
  await waitFor(() => expect(backend.of('GET /posts/p1')).toHaveLength(2));
});

it('says when there is no such post', async () => {
  stubBackend({ 'GET /posts/p1': () => refused(404) });
  renderScreen(<PostView id="p1" />);
  expect(await screen.findByRole('alert')).toHaveTextContent(
    '존재하지 않는 게시글입니다.',
  );
});
