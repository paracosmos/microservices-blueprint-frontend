import { ME_KEY } from '@blueprint/app/api';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { render } from '../../test/intl';
import { MailLanguage } from './mail-language';
import { SECTION, SettingsAccordion } from './settings-section';

const member = { id: 'u-1', email: 'kim@example.com', nickname: 'kim' };

/** The backend answers `me` to a read and `change` to a PATCH. */
const open = (me: object, change = () => Response.json(me)) => {
  const fetch = vi.fn(async (_path: string, init?: RequestInit) =>
    init?.method === 'PATCH' ? change() : Response.json(me),
  );
  vi.stubGlobal('fetch', fetch);
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <SettingsAccordion initial={Object.values(SECTION)}>
        <MailLanguage />
      </SettingsAccordion>
    </QueryClientProvider>,
  );
  return { client, fetch };
};
const select = () => screen.findByRole('combobox', { name: '언어' });

afterEach(() => vi.unstubAllGlobals());

describe('MailLanguage', () => {
  it('saves the picked language in the account', async () => {
    const { fetch } = open({ ...member, locale: 'ko' }, () =>
      Response.json({ ...member, locale: 'en' }),
    );
    expect(await select()).toHaveValue('ko');
    fireEvent.change(await select(), { target: { value: 'en' } });
    expect(await screen.findByRole('status')).toHaveTextContent(
      '저장했습니다.',
    );
    expect(await select()).toHaveValue('en');
    const [path, init] = fetch.mock.calls.at(-1) ?? [];
    expect(path).toBe('/api/backend/api/v1/users/me');
    expect(init?.method).toBe('PATCH');
    expect(JSON.parse(String(init?.body))).toEqual({ locale: 'en' });
  });

  it('keeps the saved language when the change fails', async () => {
    open(
      { ...member, locale: 'ko' },
      () => new Response(null, { status: 503 }),
    );
    fireEvent.change(await select(), { target: { value: 'en' } });
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '저장하지 못했습니다.',
    );
    expect(await select()).toHaveValue('ko');
  });

  it('is not undone by a read that was under way', async () => {
    const { client, fetch } = open({ ...member, locale: 'ko' }, () =>
      Response.json({ ...member, locale: 'en' }),
    );
    await select();
    let answer = (_response: Response) => {};
    fetch.mockImplementationOnce(
      () => new Promise((resolve) => (answer = resolve)),
    );
    void client.invalidateQueries({ queryKey: ME_KEY });
    await waitFor(() => expect(client.isFetching()).toBe(1));
    fireEvent.change(await select(), { target: { value: 'en' } });
    await screen.findByRole('status');
    await act(async () => answer(Response.json({ ...member, locale: 'ko' })));
    expect(await select()).toHaveValue('en');
  });

  it('is hidden when the backend keeps no language', async () => {
    const { client } = open(member);
    await waitFor(() => expect(client.getQueryData(ME_KEY)).toEqual(member));
    await act(async () => {});
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });
});
