import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

interface PageHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  // Where the page came from: a fixed parent, or a handler for "go back".
  back?: { label: string; to?: string; onClick?: () => void };
}

// One header for every page so title size, spacing and action placement
// don't drift page to page.
export function PageHeader({ title, description, actions, back }: PageHeaderProps) {
  const backClass = 'btn btn-quiet -ml-3 mb-1';
  return (
    <header>
      {back?.to && (
        <Link to={back.to} className={backClass}>
          <ArrowLeft className="h-4 w-4" />
          {back.label}
        </Link>
      )}
      {back?.onClick && (
        <button type="button" onClick={back.onClick} className={backClass}>
          <ArrowLeft className="h-4 w-4" />
          {back.label}
        </button>
      )}
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3 sm:items-end">
        <div className="min-w-0 flex-1 basis-40">
          <h1 className="max-w-none">{title}</h1>
          {description && <div className="mt-2 max-w-[65ch] text-sm text-muted">{description}</div>}
        </div>
        {actions && <div className="flex flex-none items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}
