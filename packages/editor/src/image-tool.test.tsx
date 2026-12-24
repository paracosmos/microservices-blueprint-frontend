import { renderCommon as render } from '@blueprint/i18n/testing';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { UploadError } from './image-tool';
import { PostEditor } from './post-editor';

const png = () => new File(['x'], 'a.png', { type: 'image/png' });

const renderEditor = (uploadImage: (file: File) => Promise<string>) => {
  const onChange = vi.fn();
  render(
    <PostEditor
      defaultValue=""
      onChange={onChange}
      uploadImage={uploadImage}
    />,
  );
  return onChange;
};

describe('ImageTool', () => {
  it('inserts the uploaded image into the Markdown', async () => {
    const uploadImage = vi
      .fn()
      .mockResolvedValue('https://cdn.example.com/a.png');
    const onChange = renderEditor(uploadImage);
    await userEvent.upload(screen.getByTestId('image-input'), png());
    expect(uploadImage).toHaveBeenCalledOnce();
    await vi.waitFor(() =>
      expect(onChange).toHaveBeenLastCalledWith(
        expect.stringContaining('![a](https://cdn.example.com/a.png)'),
      ),
    );
  });

  it('shows why an upload failed', async () => {
    const refused = new UploadError('size', { maxMegabytes: 10 });
    renderEditor(vi.fn().mockRejectedValue(refused));
    await userEvent.upload(screen.getByTestId('image-input'), png());
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '10MB 이하 이미지를 선택해 주세요.',
    );
  });

  it('hides the button when uploads are off', () => {
    render(<PostEditor defaultValue="" onChange={vi.fn()} />);
    expect(screen.queryByRole('button', { name: '이미지 넣기' })).toBeNull();
  });
});
