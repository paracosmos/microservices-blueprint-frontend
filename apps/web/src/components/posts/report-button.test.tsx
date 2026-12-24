import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { render } from '../../../test/intl';
import { ReportButton } from './report-button';

const open = (status = 204, locale: 'ko' | 'en' = 'ko') => {
  const sent = vi.fn();
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    sent(url, JSON.parse(String(init?.body)));
    return new Response(null, { status });
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ReportButton id="p1" signInHref={null} />
    </QueryClientProvider>,
    { locale },
  );
  fireEvent.click(screen.getByRole('button'));
  return sent;
};

const dialog = async () => within(await screen.findByRole('alertdialog'));

afterEach(() => vi.unstubAllGlobals());

describe('reporting a post', () => {
  it('needs a reason, sends it once and says so', async () => {
    const sent = open();
    const form = await dialog();
    const submit = form.getByRole('button', { name: '신고' });
    expect(form.getAllByRole('radio')).toHaveLength(6);
    expect(submit).toBeDisabled();
    fireEvent.click(form.getByRole('radio', { name: '스팸·광고' }));
    fireEvent.click(submit);
    expect(await screen.findByRole('status')).toHaveTextContent(
      '신고했습니다.',
    );
    expect(sent.mock.calls).toEqual([
      ['/api/backend/api/v1/posts/p1/reports', { reason: 'spam' }],
    ]);
    await waitFor(() =>
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument(),
    );
    const button = screen.getByRole('button', { name: '신고' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    await waitFor(() => expect(button).toHaveFocus());
  });

  it.each([
    [404, '이 글은 더 이상 볼 수 없습니다.'],
    [429, '요청이 많습니다. 잠시 뒤 다시 시도해 주세요.'],
    [503, '지금은 신고할 수 없습니다. 잠시 뒤 다시 시도해 주세요.'],
    [500, '신고하지 못했습니다. 다시 시도해 주세요.'],
  ])('says why it failed and keeps the choice: %i', async (status, text) => {
    open(status);
    const form = await dialog();
    fireEvent.click(form.getByRole('radio', { name: '기타' }));
    fireEvent.click(form.getByRole('button', { name: '신고' }));
    expect(await form.findByText(text)).toBeVisible();
    expect(form.getByRole('radio', { name: '기타' })).toBeChecked();
    expect(form.getByRole('button', { name: '신고' })).toBeEnabled();
  });

  it('starts over when it is opened again', async () => {
    open(500);
    const form = await dialog();
    fireEvent.click(form.getByRole('radio', { name: '기타' }));
    fireEvent.click(form.getByRole('button', { name: '신고' }));
    await form.findByText(/^신고하지 못했습니다/);
    fireEvent.click(form.getByRole('button', { name: '취소' }));
    await waitFor(() =>
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole('button', { name: '신고' }));
    const again = await dialog();
    expect(again.queryByText(/^신고하지 못했습니다/)).not.toBeInTheDocument();
    expect(again.getByRole('radio', { name: '기타' })).not.toBeChecked();
  });

  it('speaks English', async () => {
    open(204, 'en');
    const form = await dialog();
    fireEvent.click(form.getByRole('radio', { name: 'Spam or advertising' }));
    fireEvent.click(form.getByRole('button', { name: 'Report' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Reported.');
    expect(document.body).not.toHaveTextContent(/\p{Script=Hangul}/u);
  });
});
