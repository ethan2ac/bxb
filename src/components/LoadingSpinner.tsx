import { Loader2 } from 'lucide-react';

export function LoadingSpinner({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center justify-center p-12 ${className}`} role="status" aria-label="Loading">
      <Loader2 className="h-6 w-6 animate-spin text-muted motion-reduce:animate-none" />
    </div>
  );
}

function Bone({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-input bg-paper-3 motion-reduce:animate-none ${className}`} />;
}

export function ListSkeleton() {
  return (
    <div className="panel rows" aria-busy="true" aria-label="Loading">
      {Array.from({ length: 7 }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3">
          <Bone className="h-8 w-8 rounded-pill" />
          <Bone className="h-4 w-40" />
          <Bone className="ml-auto h-4 w-16" />
        </div>
      ))}
    </div>
  );
}

// Page-level loading placeholder shaped like a header plus a list.
export function PageSkeleton() {
  return (
    <div className="space-y-6">
      <div>
        <Bone className="h-7 w-40" />
        <Bone className="mt-3 h-4 w-72 max-w-full" />
      </div>
      <ListSkeleton />
    </div>
  );
}
