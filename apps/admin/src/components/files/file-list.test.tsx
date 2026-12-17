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
import { FileList } from './file-list';

const bare = {
  id: 'f1',
  ownerId: null,
  fileName: null,
  mimeType: null,
  size: null,
  status: 'deleted',
  url: null,
  createdAt: null,
  deletedAt: null,
};

beforeEach(() => visit('/files'));

const confirmDelete = async (name: string) => {
  await userEvent.click(await screen.findByRole('button', { name }));
  const dialog = within(await screen.findByRole('alertdialog'));
  await userEvent.click(dialog.getByRole('button', { name: '삭제' }));
  return dialog;
};

it('shows a dash for whatever an old file lacks', async () => {
  stubBackend({ 'GET /files': () => pageOf([bare]) });
  renderScreen(<FileList />);
  expect(await screen.findAllByRole('cell', { name: '-' })).toHaveLength(5);
});

it('links a stored file and shows its size', async () => {
  const file = {
    ...bare,
    fileName: 'cat.png',
    size: 1536,
    status: 'active',
    url: 'https://files.test/f1',
  };
  stubBackend({ 'GET /files': () => pageOf([file]) });
  renderScreen(<FileList />);
  expect(await screen.findByRole('link', { name: 'cat.png' })).toHaveAttribute(
    'href',
    'https://files.test/f1',
  );
  expect(screen.getByRole('cell', { name: '1.5 KB' })).toBeVisible();
});

it('does not link an upload that was never confirmed', async () => {
  const url = 'https://files.test/f1';
  stubBackend({
    'GET /files': () =>
      pageOf([{ ...bare, fileName: 'cat.png', status: 'pending', url }]),
  });
  renderScreen(<FileList />);
  expect(await screen.findByRole('cell', { name: 'cat.png' })).toBeVisible();
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
});

it('deletes a deleted file again and reads the list again', async () => {
  const backend = stubBackend({
    'GET /files': () => pageOf([bare]),
    'DELETE /files/f1': done,
  });
  renderScreen(<FileList />);
  await confirmDelete('삭제: f1');
  await waitFor(() => expect(backend.of('GET /files')).toHaveLength(2));
});

it('says when a file is gone already', async () => {
  stubBackend({
    'GET /files': () => pageOf([bare]),
    'DELETE /files/f1': () => refused(404),
  });
  renderScreen(<FileList />);
  const dialog = await confirmDelete('삭제: f1');
  expect(await dialog.findByRole('alert')).toHaveTextContent(
    '이미 정리된 파일입니다.',
  );
});
