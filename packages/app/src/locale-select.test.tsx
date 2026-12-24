import { renderCommon as render } from '@blueprint/i18n/testing';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';

import { LocaleSelect } from './locale-select';

const refresh = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));

afterEach(() => {
  refresh.mockClear();
  document.cookie = 'NEXT_LOCALE=; path=/; max-age=0';
});

const open = () => userEvent.click(screen.getByRole('button'));

it('keeps the picked language on the device and renders the page again', async () => {
  render(<LocaleSelect />);
  expect(screen.getByRole('button')).toHaveAccessibleName('언어: 한국어');
  await open();
  await userEvent.click(
    await screen.findByRole('menuitemradio', { name: 'English' }),
  );
  expect(document.cookie).toBe('NEXT_LOCALE=en');
  expect(refresh).toHaveBeenCalledOnce();
  await waitFor(() =>
    expect(screen.queryByRole('menu')).not.toBeInTheDocument(),
  );
});

it('marks the current language and leaves it as it is', async () => {
  render(<LocaleSelect />, { locale: 'en' });
  expect(screen.getByRole('button')).toHaveAccessibleName('Language: English');
  await open();
  const current = await screen.findByRole('menuitemradio', { name: 'English' });
  expect(current).toBeChecked();
  await userEvent.click(current);
  expect(refresh).not.toHaveBeenCalled();
});
