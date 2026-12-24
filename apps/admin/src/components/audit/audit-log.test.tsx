import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';

import { pageOf, renderScreen, stubBackend } from '../../../test/backend';
import { visit } from '../../../test/navigation';
import { AuditLog } from './audit-log';

const entry = {
  id: 'a1',
  actorId: 'u-admin',
  action: 'file.delete',
  targetType: 'file',
  targetId: 'f1',
  detail: { ownerId: null },
  createdAt: '2026-01-01T00:00:00Z',
};

it('names the action and shows a dash for a detail without a value', async () => {
  visit('/audit?tab=content');
  stubBackend({ 'GET /audit/content': () => pageOf([entry]) });
  renderScreen(<AuditLog />);
  expect(await screen.findByRole('cell', { name: '파일 삭제' })).toBeVisible();
  expect(screen.getByText('소유자: -')).toBeVisible();
});

it('names what an edit changed', async () => {
  visit('/audit?tab=content');
  stubBackend({
    'GET /audit/content': () =>
      pageOf([
        {
          ...entry,
          action: 'post.edit',
          detail: { authorId: 'u-kim', changed: ['title', 'content'] },
        },
      ]),
  });
  renderScreen(<AuditLog />);
  expect(await screen.findByRole('cell', { name: '글 수정' })).toBeVisible();
  expect(screen.getByText('변경: 제목, 내용')).toBeVisible();
});

it('shows an action it does not know as it is', async () => {
  visit('/audit?tab=content');
  stubBackend({
    'GET /audit/content': () => pageOf([{ ...entry, action: 'post.pin' }]),
  });
  renderScreen(<AuditLog />);
  expect(await screen.findByRole('cell', { name: 'post.pin' })).toBeVisible();
});

it('drops the page and the action on another tab, and keeps the rest', async () => {
  visit('/audit?action=member.suspend&targetId=t1&page=1');
  const backend = stubBackend({
    'GET /audit/members': () => pageOf([entry], 30),
    'GET /audit/content': () => pageOf([]),
  });
  renderScreen(<AuditLog />);
  await screen.findByRole('table');
  expect(backend.calls[0]?.search).toBe(
    '?page=1&size=20&targetId=t1&action=member.suspend',
  );
  await userEvent.click(screen.getByRole('tab', { name: '콘텐츠' }));
  await waitFor(() =>
    expect(backend.of('GET /audit/content')[0]?.search).toBe(
      '?page=0&size=20&targetId=t1',
    ),
  );
  expect(
    Object.fromEntries(new URLSearchParams(window.location.search)),
  ).toEqual({ targetId: 't1', tab: 'content' });
});
