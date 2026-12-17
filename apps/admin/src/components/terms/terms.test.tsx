import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  pageOf,
  refused,
  renderScreen,
  stubBackend,
} from '../../../test/backend';
import { router, visit } from '../../../test/navigation';
import { TermsForm } from './terms-form';
import { TermsList } from './terms-list';

const published = {
  id: 't1',
  kind: 'TOS',
  version: '2',
  title: 'Terms',
  content: 'Text',
  contentUrl: null,
  required: true,
  effectiveAt: '2026-01-01T00:00:00Z',
  createdAt: '2026-01-01T00:00:00Z',
};

describe('TermsList', () => {
  it('marks a version that is still to take effect', async () => {
    visit('/terms?kind=TOS');
    const later = {
      ...published,
      id: 't2',
      version: '3',
      effectiveAt: '2999-01-01T00:00:00Z',
    };
    const backend = stubBackend({
      'GET /terms': () => pageOf([later, published]),
    });
    renderScreen(<TermsList />);
    const [, first, second] = await screen.findAllByRole('row');
    expect(first).toHaveTextContent('시행 예정');
    expect(second).not.toHaveTextContent('시행 예정');
    expect(backend.calls[0]?.search).toBe('?page=0&size=20&kind=TOS');
  });
});

describe('TermsForm', () => {
  beforeEach(() => {
    vi.stubEnv('TZ', 'Asia/Seoul');
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  const fill = async (effectiveAt?: string) => {
    await userEvent.type(screen.getByLabelText('버전'), '2');
    await userEvent.type(screen.getByLabelText('제목'), 'Terms');
    await userEvent.type(screen.getByLabelText('내용'), 'Text');
    if (effectiveAt) {
      await userEvent.type(
        screen.getByLabelText('시행 시각 (선택)'),
        effectiveAt,
      );
    }
    await userEvent.click(screen.getByRole('button', { name: '발행' }));
  };

  it('shows what will be published, then sends the local time as UTC', async () => {
    const backend = stubBackend({
      'POST /terms': () => Response.json(published, { status: 201 }),
    });
    renderScreen(<TermsForm />);
    expect(screen.getByText(/시간대: Asia\/Seoul/)).toBeVisible();
    await fill('2999-01-01T09:00');

    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('종류: 이용약관');
    expect(dialog).toHaveTextContent('버전: 2');
    expect(dialog).toHaveTextContent('2999-01-01 09:00 (Asia/Seoul)');
    expect(dialog).toHaveTextContent(
      '기존 회원에게 다시 동의를 받는 화면은 아직 없습니다.',
    );
    expect(backend.calls).toEqual([]);
    await userEvent.click(
      within(dialog).getByRole('button', { name: '발행하기' }),
    );
    await waitFor(() => expect(router.push).toHaveBeenCalledWith('/terms'));
    expect(backend.calls[0]?.body).toEqual({
      kind: 'TOS',
      version: '2',
      title: 'Terms',
      content: 'Text',
      required: true,
      effectiveAt: '2999-01-01T00:00:00.000Z',
    });
  });

  it('leaves the time out when it takes effect at once', async () => {
    const backend = stubBackend({
      'POST /terms': () => Response.json(published, { status: 201 }),
    });
    renderScreen(<TermsForm />);
    await fill();
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('발행 즉시');
    await userEvent.click(
      within(dialog).getByRole('button', { name: '발행하기' }),
    );
    await waitFor(() => expect(backend.calls).toHaveLength(1));
    expect(backend.calls[0]?.body).not.toHaveProperty('effectiveAt');
  });

  it('refuses a time that has passed', async () => {
    stubBackend({});
    renderScreen(<TermsForm />);
    await fill('2020-01-01T09:00');
    expect(
      await screen.findByText(/지금보다 뒤의 시각을 입력하거나/),
    ).toBeVisible();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it.each([
    ['this version already exists', '같은 버전이 이미 있습니다.'],
    [
      'another version takes effect at that time',
      '같은 시각에 시행되는 버전이 있습니다.',
    ],
  ])('explains a conflict and keeps the text: %s', async (detail, message) => {
    stubBackend({ 'POST /terms': () => refused(409, detail) });
    renderScreen(<TermsForm />);
    await fill();
    const dialog = within(await screen.findByRole('alertdialog'));
    await userEvent.click(dialog.getByRole('button', { name: '발행하기' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent(message);
    await userEvent.click(dialog.getByRole('button', { name: '취소' }));
    expect(screen.getByLabelText('내용')).toHaveValue('Text');
    expect(router.push).not.toHaveBeenCalled();
  });
});
