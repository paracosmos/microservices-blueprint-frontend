import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { PostContent } from './post-content';

describe('PostContent', () => {
  it('renders Markdown as formatted text', () => {
    render(
      <PostContent
        markdown={'## Title\n\nSome **bold** text.\n\n- one\n- two'}
      />,
    );
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
      'Title',
    );
    expect(screen.getByText('bold').closest('strong')).not.toBeNull();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });

  it('keeps heading semantics for every Markdown level', () => {
    render(<PostContent markdown={'# Top\n\n#### Deep'} />);
    expect(screen.getByRole('heading', { name: 'Top' })).toBeVisible();
    expect(
      screen.getByRole('heading', { name: 'Deep', level: 4 }),
    ).toBeVisible();
  });

  it('keeps web links and drops script links', () => {
    render(
      <PostContent
        markdown={'[safe](https://example.com) [unsafe](javascript:alert(1))'}
      />,
    );
    expect(screen.getByText('safe').closest('a')).toHaveAttribute(
      'href',
      'https://example.com/',
    );
    expect(screen.getByText('unsafe').closest('a')).not.toHaveAttribute('href');
  });

  it('shows uploaded images and drops other image sources', () => {
    render(
      <PostContent
        markdown={
          '![](https://cdn.example.com/a.png)\n\n![](data:image/png;base64,AAAA)'
        }
      />,
    );
    const images = document.querySelectorAll('img');
    expect(images).toHaveLength(1);
    expect(images[0]).toHaveAttribute('src', 'https://cdn.example.com/a.png');
  });

  it('shows raw HTML as text', () => {
    render(<PostContent markdown={'<img src=x onerror=alert(1)>'} />);
    expect(document.querySelector('img')).toBeNull();
  });
});
