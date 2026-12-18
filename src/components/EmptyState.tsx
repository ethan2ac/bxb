import type { ReactNode } from 'react';

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="rounded-card bg-paper-2 px-6 py-10">
      {icon && <div className="mb-4 text-muted">{icon}</div>}
      <h2>{title}</h2>
      {description && <p className="mt-2 max-w-[52ch] text-sm text-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
