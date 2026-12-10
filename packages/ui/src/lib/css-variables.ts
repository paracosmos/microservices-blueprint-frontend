/** Lets inline styles set CSS custom properties without a cast. */
declare module 'react' {
  interface CSSProperties {
    [variable: `--${string}`]: string | number | undefined;
  }
}

export {};
