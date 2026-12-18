import type { ReactNode } from 'react';

interface StatCardProps {
  label: string;
  value: string | number;
  icon?: ReactNode;
  dark?: boolean;
}

export function StatCard({ label, value, icon, dark = false }: StatCardProps) {
  return (
    <div className={`rounded-card p-5 ${dark ? 'bg-ink text-paper' : 'bg-paper-2 text-ink'}`}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm">{label}</p>
          <p className="mt-1 text-2xl font-medium">{value}</p>
        </div>
        {icon}
      </div>
    </div>
  );
}
