import type * as React from 'react';

import { cn } from '@blueprint/ui/lib/utils';

/**
 * Brand mark: three solid blocks and one outlined block, i.e. independent
 * services composed into one product. Drawn with currentColor so it follows
 * the theme tokens (text-primary by default) in light and dark mode.
 * The favicons in each app's src/app (icon.svg, apple-icon.png, favicon.ico)
 * render the same paths; keep them in sync when this changes.
 */
function LogoMark({ className, ...props }: React.ComponentProps<'svg'>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      data-slot="logo-mark"
      className={cn('size-6 shrink-0 text-primary', className)}
      {...props}
    >
      <rect x="3" y="3" width="8" height="8" rx="2" />
      <rect
        x="14"
        y="4"
        width="6"
        height="6"
        rx="1.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
      <rect x="3" y="13" width="8" height="8" rx="2" />
      <rect x="13" y="13" width="8" height="8" rx="2" />
    </svg>
  );
}

/** Mark plus wordmark. The wordmark is real text, so it stays accessible and themeable. */
function Logo({
  className,
  label = 'Blueprint',
  ...props
}: React.ComponentProps<'span'> & { label?: string }) {
  return (
    <span
      data-slot="logo"
      className={cn(
        'inline-flex items-center gap-2 font-heading font-semibold',
        className,
      )}
      {...props}
    >
      <LogoMark />
      <span data-slot="logo-text">{label}</span>
    </span>
  );
}

export { Logo, LogoMark };
