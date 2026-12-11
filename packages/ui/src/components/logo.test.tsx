import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Logo, LogoMark } from './logo';

describe('Logo', () => {
  it('shows the wordmark as text and hides the mark from assistive tech', () => {
    const { container } = render(<Logo label="Blueprint Admin" />);
    expect(screen.getByText('Blueprint Admin')).toBeInTheDocument();
    expect(container.querySelector('svg')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
  });

  it('draws the mark with currentColor so theme tokens apply', () => {
    const { container } = render(<LogoMark className="size-4" />);
    const svg = container.querySelector('svg');
    expect(svg).toHaveAttribute('fill', 'currentColor');
    expect(svg).toHaveClass('size-4', 'text-primary');
  });
});
