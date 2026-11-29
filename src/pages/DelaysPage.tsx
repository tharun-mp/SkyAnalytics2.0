import { useMemo } from 'react';
import { Clock3, Timer, CalendarDays } from 'lucide-react';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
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
import { CHART, STATUS_COLOR } from '@/components/chartPalette';
import {
  monthlyStats,
  hourlyDelayTrend,
  statusBreakdown,
  computeKpis,
  fmtMins,
  fmtNum,
} from '@/data/analytics';
import { flights } from '@/data/dataset';

const tooltipStyle = {
  backgroundColor: '#0b1426',
  border: '1px solid #1b2f52',
  borderRadius: '0.75rem',
  color: '#d3e0f5',
  fontSize: '12px',
};

// Delay distribution buckets (departure delay minutes)
function delayDistribution(rows = flights) {
  const buckets = [
    { label: 'On time (≤0)', min: -9999, max: 0, count: 0 },
    { label: '1–15', min: 1, max: 15, count: 0 },
    { label: '16–30', min: 16, max: 30, count: 0 },
    { label: '31–60', min: 31, max: 60, count: 0 },
    { label: '61–120', min: 61, max: 120, count: 0 },
    { label: '>120', min: 121, max: 99999, count: 0 },
  ];
  for (const r of rows) {
    if (r.flightStatus === 'Cancelled') continue;
    const b = buckets.find((x) => r.departureDelay >= x.min && r.departureDelay <= x.max);
    if (b) b.count++;
  }
  return buckets.map(({ label, count }) => ({ label, count }));
}

export default function DelaysPage() {
  const monthly = useMemo(() => monthlyStats(), []);
  const hourly = useMemo(() => hourlyDelayTrend(), []);
  const dist = useMemo(() => delayDistribution(), []);
  const status = useMemo(() => statusBreakdown(), []);
  const kpis = useMemo(() => computeKpis(), []);

  const onTimeVsDelayed = status.filter((s) => s.status !== 'Cancelled');

  return (
    <div>
      <PageHeader
        title="Flight Delay Analysis"
        description="On-time performance, departure & arrival delay trends, monthly statistics and delay distribution."
        icon={<Clock3 size={22} />}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="On-time Flights" value={fmtNum(kpis.completed)} icon={<Timer size={20} />} accent="green" sub={`${kpis.onTimeRate.toFixed(1)}% of total`} />
        <KpiCard label="Delayed Flights" value={fmtNum(kpis.delayed)} icon={<Clock3 size={20} />} accent="amber" sub={`${((kpis.delayed / kpis.totalFlights) * 100).toFixed(1)}% of total`} />
        <KpiCard label="Avg Departure Delay" value={fmtMins(kpis.avgDepartureDelay)} icon={<Clock3 size={20} />} accent="amber" sub="Operated flights" />
        <KpiCard label="Avg Arrival Delay" value={fmtMins(kpis.avgArrivalDelay)} icon={<Clock3 size={20} />} accent="sky" sub="Operated flights" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 mt-4">
        <ChartCard title="On-time vs Delayed" subtitle="Share of non-cancelled flights" className="xl:col-span-1">
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie data={onTimeVsDelayed} dataKey="count" nameKey="status" cx="50%" cy="50%" innerRadius={55} outerRadius={95} paddingAngle={3} stroke="#0b1426" strokeWidth={2}>
                {onTimeVsDelayed.map((s) => (
                  <Cell key={s.status} fill={STATUS_COLOR[s.status]} />
                ))}
              </Pie>
              <Tooltip contentStyle={tooltipStyle} formatter={(v, n) => [fmtNum(Number(v ?? 0)), String(n ?? '')]} />
              <Legend wrapperStyle={{ fontSize: 12, color: CHART.axis }} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Monthly Delay Statistics" subtitle="Avg departure & arrival delay (min)" className="xl:col-span-2">
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={monthly} margin={{ top: 8, right: 10, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART.grid} vertical={false} />
              <XAxis dataKey="month" stroke={CHART.axis} fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke={CHART.axis} fontSize={12} tickLine={false} axisLine={false} unit="m" />
              <Tooltip contentStyle={tooltipStyle} formatter={(v) => fmtMins(Number(v ?? 0))} />
              <Legend wrapperStyle={{ fontSize: 12, color: CHART.axis }} />
              <Line type="monotone" dataKey="avgDepDelay" name="Avg Dep Delay" stroke={CHART.amber} strokeWidth={2.5} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="avgArrDelay" name="Avg Arr Delay" stroke={CHART.sky} strokeWidth={2.5} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 mt-4">
        <ChartCard title="Departure Delay by Hour of Day" subtitle="When delays accumulate">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={hourly} margin={{ top: 8, right: 10, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART.grid} vertical={false} />
              <XAxis dataKey="label" stroke={CHART.axis} fontSize={10} tickLine={false} axisLine={false} interval={2} />
              <YAxis stroke={CHART.axis} fontSize={12} tickLine={false} axisLine={false} unit="m" />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(56,189,248,0.06)' }} formatter={(v) => [fmtMins(Number(v ?? 0)), 'Avg Dep Delay']} />
              <Bar dataKey="avgDepDelay" name="Avg Dep Delay" fill={CHART.amber} radius={[4, 4, 0, 0]} barSize={10} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Delay Distribution" subtitle="Departure delay buckets">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={dist} margin={{ top: 8, right: 10, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART.grid} vertical={false} />
              <XAxis dataKey="label" stroke={CHART.axis} fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke={CHART.axis} fontSize={12} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(56,189,248,0.06)' }} formatter={(v) => [fmtNum(Number(v ?? 0)), 'Flights']} />
              <Bar dataKey="count" name="Flights" radius={[5, 5, 0, 0]} barSize={36}>
                {dist.map((_, i) => (
                  <Cell key={i} fill={CHART.palette[i % CHART.palette.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Monthly table */}
      <div className="mt-4 card p-5 animate-fadeIn">
        <div className="flex items-center gap-2 mb-4">
          <CalendarDays size={16} className="text-accent" />
          <h3 className="text-sm font-semibold text-white">Monthly Delay Breakdown</h3>
        </div>
        <div className="overflow-x-auto scroll-area">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-navy-400 border-b border-navy-700/60">
                <th className="py-2.5 px-3 font-medium">Month</th>
                <th className="py-2.5 px-3 font-medium text-right">Total</th>
                <th className="py-2.5 px-3 font-medium text-right">Completed</th>
                <th className="py-2.5 px-3 font-medium text-right">Delayed</th>
                <th className="py-2.5 px-3 font-medium text-right">Cancelled</th>
                <th className="py-2.5 px-3 font-medium text-right">Avg Dep Delay</th>
                <th className="py-2.5 px-3 font-medium text-right">Avg Arr Delay</th>
              </tr>
            </thead>
            <tbody>
              {monthly.map((m) => (
                <tr key={m.month} className="border-b border-navy-800/50 hover:bg-navy-850/40">
                  <td className="py-2.5 px-3 font-medium text-white">{m.month}</td>
                  <td className="py-2.5 px-3 text-right text-navy-100 tabular-nums">{fmtNum(m.total)}</td>
                  <td className="py-2.5 px-3 text-right text-accent-green tabular-nums">{fmtNum(m.completed)}</td>
                  <td className="py-2.5 px-3 text-right text-accent-amber tabular-nums">{fmtNum(m.delayed)}</td>
                  <td className="py-2.5 px-3 text-right text-accent-rose tabular-nums">{fmtNum(m.cancelled)}</td>
                  <td className="py-2.5 px-3 text-right text-navy-100 tabular-nums">{fmtMins(m.avgDepDelay)}</td>
                  <td className="py-2.5 px-3 text-right text-navy-100 tabular-nums">{fmtMins(m.avgArrDelay)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
