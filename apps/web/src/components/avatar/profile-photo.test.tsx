import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { render } from '../../../test/intl';
import { ProfilePhoto } from './profile-photo';

const member = { id: 'u-1', email: 'kim@example.com', nickname: 'kim' };
const uploaded = { url: 'https://photos.example/a?v=2', source: 'upload' };
const google = { url: 'https://lh3.googleusercontent.com/a', source: 'google' };
const AVATAR = '/api/backend/api/v1/users/me/avatar';

/** Answers `me` to reads, in order, and `change` to a change of the photo. */
const open = (
  me: object[],
  change: () => Response = () => Response.json(uploaded),
  locale: 'ko' | 'en' = 'ko',
) => {
  const reads = [...me];
  const fetch = vi.fn(async (path: string, _init?: RequestInit) =>
    path === AVATAR
      ? change()
      : Response.json(reads.length > 1 ? reads.shift() : reads[0]),
  );
  vi.stubGlobal('fetch', fetch);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ProfilePhoto />
    </QueryClientProvider>,
    { locale },
  );
  return fetch;
};

const pick = async (name = '사진 바꾸기') => {
  await screen.findByRole('button', { name });
  fireEvent.change(screen.getByLabelText(name, { selector: 'input' }), {
    target: { files: [new File(['x'], 'me.png', { type: 'image/png' })] },
  });
  return within(await screen.findByRole('alertdialog'));
};

const bitmap = { width: 800, height: 400, close: vi.fn() };
const context = { fillRect: vi.fn(), drawImage: vi.fn() };

beforeEach(() => {
  vi.stubGlobal(
    'createImageBitmap',
    vi.fn(async () => bitmap),
  );
  vi.stubGlobal(
    'Image',
    class {
      onload?: () => void;
      set src(_url: string) {
        queueMicrotask(() => this.onload?.());
      }
    },
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    context as unknown as RenderingContext,
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(
    (done, type) => done(new Blob(['photo'], { type })),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  bitmap.close.mockClear();
  context.drawImage.mockClear();
});

describe('the profile photo', () => {
  it('is hidden with a backend that keeps none', async () => {
    const fetch = open([member]);
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('shows the first letter without a photo, and nothing to delete', async () => {
    open([{ ...member, avatar: null }]);
    expect(await screen.findByText('K')).toBeVisible();
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });

  it("shows a provider's photo without telling it where, and leaves it alone", async () => {
    open([{ ...member, avatar: google }]);
    const photo = await screen.findByRole('img', { name: '내 프로필 사진' });
    expect(photo).toHaveAttribute('src', google.url);
    expect(photo).toHaveAttribute('referrerpolicy', 'no-referrer');
    expect(
      screen.queryByRole('button', { name: '사진 지우기' }),
    ).not.toBeInTheDocument();
  });

  it('sends the cropped photo and shows it', async () => {
    const fetch = open([{ ...member, avatar: null }]);
    const dialog = await pick();
    expect(context.drawImage).toHaveBeenLastCalledWith(
      ...[bitmap, 200, 0, 400, 400, 0, 0, 512, 512],
    );
    expect(dialog.getByRole('slider', { name: '세로 위치' })).toBeDisabled();
    fireEvent.change(dialog.getByRole('slider', { name: '가로 위치' }), {
      target: { value: '1' },
    });
    fireEvent.change(dialog.getByRole('slider', { name: '확대' }), {
      target: { value: '2' },
    });
    expect(context.drawImage).toHaveBeenLastCalledWith(
      ...[bitmap, 600, 100, 200, 200, 0, 0, 512, 512],
    );
    fireEvent.click(dialog.getByRole('button', { name: '저장' }));

    expect(
      await screen.findByRole('img', { name: '내 프로필 사진' }),
    ).toHaveAttribute('src', uploaded.url);
    const [path, init] = fetch.mock.calls.at(-1) ?? [];
    expect(path).toBe(AVATAR);
    expect(init).toMatchObject({
      method: 'PUT',
      headers: { 'content-type': 'image/webp' },
    });
    await waitFor(() => expect(bitmap.close).toHaveBeenCalledOnce());
    expect(screen.getByRole('button', { name: '사진 지우기' })).toBeEnabled();
  });

  it.each([
    [415, '이 사진은 쓸 수 없습니다. 다른 사진을 골라 주세요.'],
    [503, '지금은 사진을 저장할 수 없습니다. 잠시 뒤 다시 시도해 주세요.'],
    [500, '저장하지 못했습니다. 다시 시도해 주세요.'],
  ])(
    'says why it was not saved and keeps the crop: %i',
    async (status, text) => {
      open([{ ...member, avatar: null }], () => new Response(null, { status }));
      const dialog = await pick();
      const zoom = dialog.getByRole('slider', { name: '확대' });
      fireEvent.change(zoom, { target: { value: '3' } });
      fireEvent.click(dialog.getByRole('button', { name: '저장' }));
      expect(await dialog.findByText(text)).toBeVisible();
      expect(zoom).toHaveValue('3');
      expect(dialog.getByRole('button', { name: '저장' })).toBeEnabled();
    },
  );

  it('follows one pointer by its place on the page', async () => {
    open([{ ...member, avatar: null }]);
    const dialog = await pick();
    const preview = dialog.getByRole('img', { name: '잘린 사진 미리보기' });
    preview.setPointerCapture = vi.fn();
    preview.getBoundingClientRect = () => ({ width: 200 }) as DOMRect;
    const across = dialog.getByRole('slider', { name: '가로 위치' });
    fireEvent.pointerDown(preview, { pointerId: 1, clientX: 100, clientY: 9 });
    fireEvent.pointerDown(preview, { pointerId: 2, clientX: 10, clientY: 9 });
    fireEvent.pointerMove(preview, { pointerId: 1, clientX: 150, clientY: 9 });
    fireEvent.pointerMove(preview, { pointerId: 2, clientX: 190, clientY: 9 });
    expect(across).toHaveValue('0.25');
    fireEvent.pointerUp(preview, { pointerId: 1 });
    fireEvent.pointerMove(preview, { pointerId: 1, clientX: 10, clientY: 9 });
    expect(across).toHaveValue('0.25');
  });

  it('keeps the last pick and closes the others', async () => {
    let finish = (_image: ImageBitmap) => {};
    const late = { ...bitmap, close: vi.fn() };
    open([{ ...member, avatar: null }]);
    vi.mocked(createImageBitmap).mockReturnValueOnce(
      new Promise((resolve) => (finish = resolve)),
    );
    await screen.findByRole('button', { name: '사진 바꾸기' });
    fireEvent.change(
      screen.getByLabelText('사진 바꾸기', { selector: 'input' }),
      { target: { files: [new File(['x'], 'first.png')] } },
    );
    await pick();
    finish(late);
    await waitFor(() => expect(late.close).toHaveBeenCalledOnce());
    expect(bitmap.close).not.toHaveBeenCalled();
    cleanup();
    expect(bitmap.close).toHaveBeenCalledOnce();
  });

  it('refuses a file the browser cannot open', async () => {
    open([{ ...member, avatar: null }]);
    vi.mocked(createImageBitmap).mockRejectedValue(new Error('not an image'));
    await screen.findByRole('button', { name: '사진 바꾸기' });
    fireEvent.change(
      screen.getByLabelText('사진 바꾸기', { selector: 'input' }),
      { target: { files: [new File(['x'], 'me.txt')] } },
    );
    expect(await screen.findByText(/사진으로 열 수 없습니다/)).toBeVisible();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it("deletes an upload and shows the provider's photo again", async () => {
    const fetch = open(
      [
        { ...member, avatar: uploaded },
        { ...member, avatar: google },
      ],
      () => new Response(null, { status: 204 }),
    );
    fireEvent.click(await screen.findByRole('button', { name: '사진 지우기' }));
    const dialog = within(await screen.findByRole('alertdialog'));
    fireEvent.click(dialog.getByRole('button', { name: '사진 지우기' }));
    await waitFor(() =>
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument(),
    );
    expect(
      await screen.findByRole('img', { name: '내 프로필 사진' }),
    ).toHaveAttribute('src', google.url);
    expect(fetch).toHaveBeenCalledWith(AVATAR, { method: 'DELETE' });
  });

  it('speaks English', async () => {
    open([{ ...member, avatar: uploaded }], undefined, 'en');
    await pick('Change photo');
    expect(document.body).not.toHaveTextContent(/\p{Script=Hangul}/u);
  });
});
