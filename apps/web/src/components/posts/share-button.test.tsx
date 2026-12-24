import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { render } from '../../../test/intl';
import { ShareButton } from './share-button';

const COPIED = '링크를 복사했습니다.';
const FAILED = '공유하지 못했습니다. 주소창의 주소를 복사해 주세요.';
const url = `${location.origin}/posts/p1`;

/** Stands in for the browser's share sheet and clipboard; both work unless told otherwise. */
const press = ({
  share,
  canShare,
  writeText = vi.fn(async () => undefined),
}: {
  share?: () => Promise<void>;
  canShare?: () => boolean;
  writeText?: () => Promise<void>;
}) => {
  history.replaceState(null, '', '/posts/p1?from=list#comments');
  vi.stubGlobal('navigator', { share, canShare, clipboard: { writeText } });
  render(<ShareButton title="Hello" />);
  fireEvent.click(screen.getByRole('button', { name: '공유' }));
  return writeText;
};

const settled = () =>
  waitFor(() =>
    expect(screen.getByRole('button')).not.toHaveAttribute('aria-busy'),
  );

afterEach(() => vi.unstubAllGlobals());

describe('sharing a post', () => {
  it('opens the share sheet with the plain address', async () => {
    const share = vi.fn(async () => undefined);
    const writeText = press({ share });
    await settled();
    expect(share).toHaveBeenCalledWith({ title: 'Hello', url });
    expect(writeText).not.toHaveBeenCalled();
  });

  it('says nothing when the member closes the sheet', async () => {
    const writeText = press({
      share: async () => {
        throw new DOMException('closed', 'AbortError');
      },
    });
    await settled();
    expect(writeText).not.toHaveBeenCalled();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it.each<[string, Parameters<typeof press>[0]]>([
    ['there is no share sheet', {}],
    [
      'the sheet refuses the address',
      { share: async () => undefined, canShare: () => false },
    ],
    [
      'the sheet fails',
      {
        share: () =>
          Promise.reject(new DOMException('denied', 'NotAllowedError')),
      },
    ],
  ])('copies the address when %s', async (_name, browser) => {
    const writeText = press(browser);
    expect(await screen.findByRole('status')).toHaveTextContent(COPIED);
    expect(writeText).toHaveBeenCalledWith(url);
  });

  it('points to the address bar when copying fails too', async () => {
    press({ writeText: () => Promise.reject(new Error('denied')) });
    expect(await screen.findByRole('alert')).toHaveTextContent(FAILED);
  });
});
