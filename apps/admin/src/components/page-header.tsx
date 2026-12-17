import type { ReactNode } from 'react';

interface PageHeaderProps {
  title: string;
  action?: ReactNode;
}

export const PageHeader = ({ title, action }: PageHeaderProps) => (
  <div className="flex items-center justify-between gap-4">
    {/* Takes the focus when the button that had it is gone. */}
    <h1
      tabIndex={-1}
      className="font-heading text-2xl font-semibold tracking-tight outline-none"
    >
      {title}
    </h1>
    {action}
  </div>
);
