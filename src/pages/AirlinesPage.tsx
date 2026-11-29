import { useMemo, useState } from 'react';
import { Plane, Trophy, Filter } from 'lucide-react';
import {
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
  Cell,
} from 'recharts';
import ChartCard from '@/components/ChartCard';
import PageHeader from '@/components/PageHeader';
import { CHART } from '@/components/chartPalette';
import { airlineStats, fmtNum, fmtMins } from '@/data/analytics';
import { ALL_AIRLINES } from '@/data/analytics';

const tooltipStyle = {
  backgroundColor: '#0b1426',
  border: '1px solid #1b2f52',
  borderRadius: '0.75rem',
  color: '#d3e0f5',
  fontSize: '12px',
};

type Metric = 'total' | 'avgDepDelay' | 'avgArrDelay' | 'cancellationPct' | 'onTimeRate';

const METRICS: { key: Metric; label: string; fmt: (n: number) => string }[] = [
  { key: 'total', label: 'Total Flights', fmt: (n) => fmtNum(n) },
  { key: 'avgDepDelay', label: 'Avg Departure Delay', fmt: (n) => fmtMins(n) },
  { key: 'avgArrDelay', label: 'Avg Arrival Delay', fmt: (n) => fmtMins(n) },
  { key: 'cancellationPct', label: 'Cancellation %', fmt: (n) => `${n.toFixed(1)}%` },
  { key: 'onTimeRate', label: 'On-time Rate', fmt: (n) => `${n.toFixed(1)}%` },
];

export default function AirlinesPage() {
  const stats = useMemo(() => airlineStats(), []);
  const [metric, setMetric] = useState<Metric>('total');
  const [selected, setSelected] = useState<string>(ALL_AIRLINES[0]);

  const selectedStat = stats.find((s) => s.airline === selected) ?? stats[0];
  const ranked = useMemo(
    () =>
      [...stats]
        .sort((a, b) => b.total - a.total || b.onTimeRate - a.onTimeRate)
        .slice(0, 5),
    [stats],
  );

  const activeMetric = METRICS.find((m) => m.key === metric)!;
  const maxVal = Math.max(...stats.map((s) => s[metric]));

  return (
    <div>
      <PageHeader
        title="Airline Performance"
        description="Carrier-wise flight statistics, delay comparison, cancellation rates and top performers."
        icon={<Plane size={22} />}
      />

      {/* Airline selector + ranked cards */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <ChartCard title="Top-Performing Airlines" subtitle="Ranked by volume, then on-time rate" className="xl:col-span-1">
          <div className="space-y-3">
            {ranked.map((s, i) => (
              <div
                key={s.airline}
                className="flex items-center gap-3 rounded-xl bg-navy-850/60 border border-navy-700/50 p-3"
              >
                <div className={`flex h-9 w-9 items-center justify-center rounded-lg font-bold text-sm ${i === 0 ? 'bg-accent-amber/15 text-accent-amber ring-1 ring-accent-amber/30' : 'bg-navy-700/50 text-navy-200'}`}>
                  {i + 1}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-white truncate">{s.airline}</p>
                  <p className="text-xs text-navy-400">{fmtNum(s.total)} flights · {s.onTimeRate.toFixed(1)}% on-time</p>
                </div>
                {i === 0 && <Trophy size={18} className="text-accent-amber" />}
              </div>
            ))}
          </div>
        </ChartCard>

        <ChartCard
          title="Airline Comparison"
          subtitle={activeMetric.label}
          className="xl:col-span-2"
          actions={
            <select className="input !w-auto !py-1.5" value={metric} onChange={(e) => setMetric(e.target.value as Metric)}>
              {METRICS.map((m) => (
                <option key={m.key} value={m.key}>{m.label}</option>
              ))}
            </select>
          }
        >
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={stats} margin={{ top: 8, right: 10, left: -12, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART.grid} vertical={false} />
              <XAxis dataKey="airline" stroke={CHART.axis} fontSize={10} tickLine={false} axisLine={false} interval={0} angle={-25} textAnchor="end" height={64} />
              <YAxis stroke={CHART.axis} fontSize={12} tickLine={false} axisLine={false} domain={[0, Math.ceil(maxVal * 1.1)]} />
              <Tooltip
                contentStyle={tooltipStyle}
                cursor={{ fill: 'rgba(56,189,248,0.06)' }}
                formatter={(v) => [activeMetric.fmt(Number(v ?? 0)), activeMetric.label]}
              />
              <Bar dataKey={metric} name={activeMetric.label} radius={[5, 5, 0, 0]} barSize={26}>
                {stats.map((s, i) => (
                  <Cell key={s.airline} fill={CHART.palette[i % CHART.palette.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Detail comparison */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 mt-4">
        <ChartCard title="Average Delays by Airline" subtitle="Departure vs Arrival (minutes)">
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={stats} margin={{ top: 8, right: 10, left: -12, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART.grid} vertical={false} />
              <XAxis dataKey="airline" stroke={CHART.axis} fontSize={10} tickLine={false} axisLine={false} interval={0} angle={-25} textAnchor="end" height={64} />
              <YAxis stroke={CHART.axis} fontSize={12} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(56,189,248,0.06)' }} formatter={(v) => fmtMins(Number(v ?? 0))} />
              <Legend wrapperStyle={{ fontSize: 12, color: CHART.axis }} />
              <Bar dataKey="avgDepDelay" name="Avg Dep Delay" fill={CHART.amber} radius={[4, 4, 0, 0]} barSize={12} />
              <Bar dataKey="avgArrDelay" name="Avg Arr Delay" fill={CHART.sky} radius={[4, 4, 0, 0]} barSize={12} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Cancellation Percentage by Airline" subtitle="Lower is better">
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={stats} margin={{ top: 8, right: 10, left: -12, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART.grid} vertical={false} />
              <XAxis dataKey="airline" stroke={CHART.axis} fontSize={10} tickLine={false} axisLine={false} interval={0} angle={-25} textAnchor="end" height={64} />
              <YAxis stroke={CHART.axis} fontSize={12} tickLine={false} axisLine={false} unit="%" />
              <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${Number(v ?? 0).toFixed(1)}%`, 'Cancellation']} />
              <Line type="monotone" dataKey="cancellationPct" name="Cancellation %" stroke={CHART.rose} strokeWidth={2.5} dot={{ r: 4, fill: CHART.rose }} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Detail table for selected airline */}
      <div className="mt-4 card p-5 animate-fadeIn">
        <div className="flex items-center justify-between gap-3 mb-4">
          <h3 className="text-sm font-semibold text-white">Airline Statistics Table</h3>
          <div className="flex items-center gap-2">
            <Filter size={14} className="text-navy-400" />
            <select className="input !w-auto !py-1.5" value={selected} onChange={(e) => setSelected(e.target.value)}>
              {ALL_AIRLINES.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Mini summary for selected */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
          {[
            { l: 'Total Flights', v: fmtNum(selectedStat.total) },
            { l: 'On-time Rate', v: `${selectedStat.onTimeRate.toFixed(1)}%` },
            { l: 'Avg Dep Delay', v: fmtMins(selectedStat.avgDepDelay) },
            { l: 'Cancellation %', v: `${selectedStat.cancellationPct.toFixed(1)}%` },
          ].map((x) => (
            <div key={x.l} className="rounded-lg bg-navy-850/60 p-3">
              <p className="text-xs text-navy-400">{x.l}</p>
              <p className="text-white font-semibold mt-1">{x.v}</p>
            </div>
          ))}
        </div>

        <div className="overflow-x-auto scroll-area">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-navy-400 border-b border-navy-700/60">
                <th className="py-2.5 px-3 font-medium">Airline</th>
                <th className="py-2.5 px-3 font-medium text-right">Total</th>
                <th className="py-2.5 px-3 font-medium text-right">Completed</th>
                <th className="py-2.5 px-3 font-medium text-right">Delayed</th>
                <th className="py-2.5 px-3 font-medium text-right">Cancelled</th>
                <th className="py-2.5 px-3 font-medium text-right">Avg Dep Delay</th>
                <th className="py-2.5 px-3 font-medium text-right">Avg Arr Delay</th>
                <th className="py-2.5 px-3 font-medium text-right">Cancel %</th>
                <th className="py-2.5 px-3 font-medium text-right">On-time %</th>
              </tr>
            </thead>
            <tbody>
              {stats.map((s) => (
                <tr
                  key={s.airline}
                  onClick={() => setSelected(s.airline)}
                  className={`border-b border-navy-800/50 cursor-pointer transition ${s.airline === selected ? 'bg-accent/10' : 'hover:bg-navy-850/40'}`}
                >
                  <td className="py-2.5 px-3 font-medium text-white">{s.airline}</td>
                  <td className="py-2.5 px-3 text-right text-navy-100 tabular-nums">{fmtNum(s.total)}</td>
                  <td className="py-2.5 px-3 text-right text-accent-green tabular-nums">{fmtNum(s.completed)}</td>
                  <td className="py-2.5 px-3 text-right text-accent-amber tabular-nums">{fmtNum(s.delayed)}</td>
                  <td className="py-2.5 px-3 text-right text-accent-rose tabular-nums">{fmtNum(s.cancelled)}</td>
                  <td className="py-2.5 px-3 text-right text-navy-100 tabular-nums">{fmtMins(s.avgDepDelay)}</td>
                  <td className="py-2.5 px-3 text-right text-navy-100 tabular-nums">{fmtMins(s.avgArrDelay)}</td>
                  <td className="py-2.5 px-3 text-right text-navy-100 tabular-nums">{s.cancellationPct.toFixed(1)}%</td>
                  <td className="py-2.5 px-3 text-right text-navy-100 tabular-nums">{s.onTimeRate.toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
