import type { ReactNode } from 'react';

interface KpiCardProps {
  label: string;
  value: string | number;
  sub?: string;
  icon: ReactNode;
  accent?: 'sky' | 'amber' | 'rose' | 'green' | 'teal' | 'navy';
  trend?: { value: string; up?: boolean };
}

const ACCENT: Record<string, { ring: string; text: string; bg: string }> = {
  sky: { ring: 'ring-accent/30', text: 'text-accent', bg: 'bg-accent/10' },
  amber: { ring: 'ring-accent-amber/30', text: 'text-accent-amber', bg: 'bg-accent-amber/10' },
  rose: { ring: 'ring-accent-rose/30', text: 'text-accent-rose', bg: 'bg-accent-rose/10' },
  green: { ring: 'ring-accent-green/30', text: 'text-accent-green', bg: 'bg-accent-green/10' },
  teal: { ring: 'ring-accent-teal/30', text: 'text-accent-teal', bg: 'bg-accent-teal/10' },
  navy: { ring: 'ring-navy-400/30', text: 'text-navy-200', bg: 'bg-navy-700/40' },
};

export default function KpiCard({ label, value, sub, icon, accent = 'sky', trend }: KpiCardProps) {
  const a = ACCENT[accent];
  return (
    <div className="kpi-card animate-fadeIn">
      <div className="flex items-start justify-between">
        <div className="min-w-0">
          <p className="text-xs font-medium text-navy-300 uppercase tracking-wider truncate">{label}</p>
          <p className="mt-2 text-2xl font-bold text-white tabular-nums">{value}</p>
          {sub && <p className="mt-1 text-xs text-navy-400 truncate">{sub}</p>}
        </div>
        <div className={`shrink-0 rounded-xl p-2.5 ring-1 ${a.bg} ${a.ring} ${a.text}`}>{icon}</div>
      </div>
      {trend && (
        <div className="mt-3 flex items-center gap-1.5 text-xs">
          <span className={trend.up ? 'text-accent-green' : 'text-accent-rose'}>
            {trend.up ? '▲' : '▼'} {trend.value}
          </span>
          <span className="text-navy-400">vs prior band</span>
        </div>
      )}
    </div>
  );
}
