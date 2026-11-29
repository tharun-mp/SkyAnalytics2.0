import { useMemo } from 'react';
import { Activity, CheckCircle2, Clock3, XCircle, AlertTriangle } from 'lucide-react';
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import ChartCard from '@/components/ChartCard';
import PageHeader from '@/components/PageHeader';
import KpiCard from '@/components/KpiCard';
import { CHART, STATUS_COLOR, CANCEL_REASON_COLOR } from '@/components/chartPalette';
import { statusBreakdown, cancellationReasonStats, monthlyStats, fmtNum } from '@/data/analytics';

const tooltipStyle = {
  backgroundColor: '#0b1426',
  border: '1px solid #1b2f52',
  borderRadius: '0.75rem',
  color: '#d3e0f5',
  fontSize: '12px',
};

export default function StatusPage() {
  const status = useMemo(() => statusBreakdown(), []);
  const reasons = useMemo(() => cancellationReasonStats(), []);
  const monthly = useMemo(() => monthlyStats(), []);

  const statusCards = [
    { stat: status.find((s) => s.status === 'Completed')!, icon: <CheckCircle2 size={20} />, accent: 'green' as const },
    { stat: status.find((s) => s.status === 'Delayed')!, icon: <Clock3 size={20} />, accent: 'amber' as const },
    { stat: status.find((s) => s.status === 'Cancelled')!, icon: <XCircle size={20} />, accent: 'rose' as const },
  ];

  return (
    <div>
      <PageHeader
        title="Flight Status"
        description="Completed, delayed and cancelled flight breakdowns with cancellation reasons and monthly trends."
        icon={<Activity size={22} />}
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {statusCards.map(({ stat, icon, accent }) => (
          <KpiCard key={stat.status} label={stat.status} value={fmtNum(stat.count)} icon={icon} accent={accent} sub={`${stat.pct.toFixed(1)}% of all flights`} />
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 mt-4">
        <ChartCard title="Flight Status Distribution" subtitle="All flights">
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={status}
                dataKey="count"
                nameKey="status"
                cx="50%"
                cy="50%"
                outerRadius={88}
                paddingAngle={3}
                stroke="#0b1426"
                strokeWidth={2}
                label={({ name, percent }) => `${name ?? ''} (${((percent ?? 0) * 100).toFixed(0)}%)`}
                labelLine={false}
              >
                {status.map((s) => (
                  <Cell key={s.status} fill={STATUS_COLOR[s.status]} />
                ))}
              </Pie>
              <Tooltip contentStyle={tooltipStyle} formatter={(v, n) => [fmtNum(Number(v ?? 0)), String(n ?? '')]} />
              <Legend wrapperStyle={{ fontSize: 12, color: CHART.axis }} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Cancellation Reasons" subtitle="Why flights were cancelled">
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={reasons} layout="vertical" margin={{ top: 4, right: 20, left: 10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART.grid} horizontal={false} />
              <XAxis type="number" stroke={CHART.axis} fontSize={12} tickLine={false} axisLine={false} />
              <YAxis type="category" dataKey="reason" stroke={CHART.axis} fontSize={11} tickLine={false} axisLine={false} width={120} />
              <Tooltip
                contentStyle={tooltipStyle}
                cursor={{ fill: 'rgba(56,189,248,0.06)' }}
                formatter={(v, _n, p) => [`${fmtNum(Number(v ?? 0))} (${(((p?.payload as { pct?: number } | undefined)?.pct) ?? 0).toFixed(1)}%)`, 'Cancellations']}
              />
              <Bar dataKey="count" name="Cancellations" radius={[0, 6, 6, 0]} barSize={18}>
                {reasons.map((r) => (
                  <Cell key={r.reason} fill={CANCEL_REASON_COLOR[r.reason] ?? CHART.navy} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <ChartCard title="Monthly Cancellation Trends" subtitle="Cancelled flights per month" className="mt-4">
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={monthly} margin={{ top: 8, right: 10, left: -12, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={CHART.grid} vertical={false} />
            <XAxis dataKey="month" stroke={CHART.axis} fontSize={12} tickLine={false} axisLine={false} />
            <YAxis stroke={CHART.axis} fontSize={12} tickLine={false} axisLine={false} />
            <Tooltip contentStyle={tooltipStyle} formatter={(v) => [fmtNum(Number(v ?? 0)), 'Cancelled']} />
            <Line type="monotone" dataKey="cancelled" name="Cancelled" stroke={CHART.rose} strokeWidth={2.5} dot={{ r: 4, fill: CHART.rose }} />
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* Reason breakdown table */}
      <div className="mt-4 card p-5 animate-fadeIn">
        <div className="flex items-center gap-2 mb-4">
          <AlertTriangle size={16} className="text-accent-amber" />
          <h3 className="text-sm font-semibold text-white">Cancellation Reason Breakdown</h3>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {reasons.map((r) => (
            <div key={r.reason} className="rounded-xl bg-navy-850/60 border border-navy-700/50 p-4">
              <div className="flex items-center gap-2 mb-2">
                <span className="h-3 w-3 rounded-full" style={{ background: CANCEL_REASON_COLOR[r.reason] ?? CHART.navy }} />
                <p className="text-sm font-medium text-white">{r.reason}</p>
              </div>
              <p className="text-2xl font-bold text-white tabular-nums">{fmtNum(r.count)}</p>
              <p className="text-xs text-navy-400 mt-1">{r.pct.toFixed(1)}% of cancellations</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
