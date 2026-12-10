import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { PostEditor } from './post-editor';

describe('PostEditor', () => {
  it('starts from Markdown and offers the formatting tools', () => {
    render(
      <PostEditor
        labelledBy="content-label"
        defaultValue={'**Hello**'}
        onChange={vi.fn()}
        isInvalid
        describedBy="content-error"
      />,
    );
    const box = screen.getByRole('textbox');
    expect(box).toHaveAttribute('aria-invalid', 'true');
    expect(box).toHaveAttribute('aria-describedby', 'content-error');
    expect(screen.getByText('Hello').closest('strong')).not.toBeNull();
    expect(screen.getByRole('group', { name: 'Formatting' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Bold' })).toHaveAttribute(
      'aria-pressed',
    );
  });
});
