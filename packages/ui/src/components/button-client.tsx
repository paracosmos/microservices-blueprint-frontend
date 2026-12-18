'use client';

import { Button as ButtonPrimitive } from '@base-ui/react/button';
import type { VariantProps } from 'class-variance-authority';
import { cn } from 'cn';
import { Loader2Icon } from 'lucide-react';
import type * as React from 'react';

import { useInFlight } from '@blueprint/ui/hooks/use-in-flight';

import { buttonVariants } from './button-variants';

type ButtonProps = Omit<ButtonPrimitive.Props, 'onClick'> &
  VariantProps<typeof buttonVariants> & {
    /** Shows a spinner and ignores presses while a request runs. */
    loading?: boolean;
    /** A returned promise keeps the button locked until it settles. */
    onClick?: (event: React.MouseEvent<HTMLButtonElement>) => unknown;
  };

function Button({
  className,
  variant = 'default',
  size = 'default',
  loading = false,
  disabled,
  focusableWhenDisabled,
  onClick,
  children,
  ...props
}: ButtonProps) {
  const { pending, guard } = useInFlight();
  const busy = loading || pending;

  return (
    <ButtonPrimitive
      data-slot="button"
      data-loading={busy || undefined}
      aria-busy={busy || undefined}
      className={cn(buttonVariants({ variant, size, className }))}
      disabled={disabled || busy}
      focusableWhenDisabled={focusableWhenDisabled || busy}
      onClick={guard(onClick)}
      {...props}
    >
      {busy ? (
        <>
          <span className="inline-flex items-center justify-center gap-[inherit] opacity-0">
            {children}
          </span>
          <Loader2Icon
            data-slot="button-spinner"
            aria-hidden="true"
            className="absolute inset-0 m-auto animate-spin"
          />
        </>
      ) : (
        children
      )}
    </ButtonPrimitive>
  );
}

export { Button, type ButtonProps };
