import { useMemo } from 'react';
import {
  Plane,
  Building2,
  CheckCircle2,
  Clock3,
  XCircle,
  ArrowDownToLine,
  ArrowUpToLine,
  TrendingUp,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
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
import KpiCard from '@/components/KpiCard';
import ChartCard from '@/components/ChartCard';
import PageHeader from '@/components/PageHeader';
import { CHART, STATUS_COLOR } from '@/components/chartPalette';
import {
  computeKpis,
  monthlyStats,
  statusBreakdown,
  airlineStats,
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

export default function OverviewPage() {
  const kpis = useMemo(() => computeKpis(), []);
  const monthly = useMemo(() => monthlyStats(), []);
  const status = useMemo(() => statusBreakdown(), []);
  const topAirlines = useMemo(() => airlineStats().slice(0, 6), []);

  return (
    <div>
      <PageHeader
        title="Dashboard Overview"
        description="Synthetic airline flight performance across 8 carriers and 12 major U.S. airports (2025). Data is generated for demonstration purposes."
        icon={<Plane size={22} />}
        actions={
          <div className="badge bg-accent/10 text-accent ring-1 ring-accent/30">
            <span className="h-1.5 w-1.5 rounded-full bg-accent animate-pulse" /> Live Demo Data
          </div>
        }
      />

      {/* KPI grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
        <KpiCard label="Total Flights" value={fmtNum(kpis.totalFlights)} icon={<Plane size={20} />} accent="sky" sub="Synthetic records" />
        <KpiCard label="Total Airlines" value={kpis.totalAirlines} icon={<Plane size={20} />} accent="teal" sub="Carriers tracked" />
        <KpiCard label="Total Airports" value={kpis.totalAirports} icon={<Building2 size={20} />} accent="navy" sub="Source + Destination" />
        <KpiCard label="Completed Flights" value={fmtNum(kpis.completed)} icon={<CheckCircle2 size={20} />} accent="green" sub={`${kpis.onTimeRate.toFixed(1)}% on-time`} />
        <KpiCard label="Delayed Flights" value={fmtNum(kpis.delayed)} icon={<Clock3 size={20} />} accent="amber" sub={`${((kpis.delayed / kpis.totalFlights) * 100).toFixed(1)}% of total`} />
        <KpiCard label="Cancelled Flights" value={fmtNum(kpis.cancelled)} icon={<XCircle size={20} />} accent="rose" sub={`${((kpis.cancelled / kpis.totalFlights) * 100).toFixed(1)}% of total`} />
        <KpiCard label="Avg Departure Delay" value={fmtMins(kpis.avgDepartureDelay)} icon={<ArrowUpToLine size={20} />} accent="amber" sub="Across operated flights" />
        <KpiCard label="Avg Arrival Delay" value={fmtMins(kpis.avgArrivalDelay)} icon={<ArrowDownToLine size={20} />} accent="sky" sub="Across operated flights" />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 mt-6">
        <ChartCard
          title="Monthly Flight Volume"
          subtitle="Completed vs Delayed vs Cancelled"
          className="xl:col-span-2"
        >
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={monthly} margin={{ top: 8, right: 10, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="gCompleted" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={CHART.green} stopOpacity={0.5} />
                  <stop offset="100%" stopColor={CHART.green} stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="gDelayed" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={CHART.amber} stopOpacity={0.5} />
                  <stop offset="100%" stopColor={CHART.amber} stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="gCancelled" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={CHART.rose} stopOpacity={0.45} />
                  <stop offset="100%" stopColor={CHART.rose} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART.grid} vertical={false} />
              <XAxis dataKey="month" stroke={CHART.axis} fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke={CHART.axis} fontSize={12} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: 12, color: CHART.axis }} />
              <Area type="monotone" dataKey="completed" name="Completed" stroke={CHART.green} fill="url(#gCompleted)" strokeWidth={2} />
              <Area type="monotone" dataKey="delayed" name="Delayed" stroke={CHART.amber} fill="url(#gDelayed)" strokeWidth={2} />
              <Area type="monotone" dataKey="cancelled" name="Cancelled" stroke={CHART.rose} fill="url(#gCancelled)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Flight Status Distribution" subtitle="Share of all flights">
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={status}
                dataKey="count"
                nameKey="status"
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={100}
                paddingAngle={3}
                stroke="#0b1426"
                strokeWidth={2}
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
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 mt-4">
        <ChartCard title="Top Airlines by Flight Volume" subtitle="Top 6 carriers">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={topAirlines} layout="vertical" margin={{ top: 4, right: 20, left: 10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART.grid} horizontal={false} />
              <XAxis type="number" stroke={CHART.axis} fontSize={12} tickLine={false} axisLine={false} />
              <YAxis
                type="category"
                dataKey="airline"
                stroke={CHART.axis}
                fontSize={11}
                tickLine={false}
                axisLine={false}
                width={120}
              />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(56,189,248,0.06)' }} />
              <Bar dataKey="total" name="Flights" fill={CHART.sky} radius={[0, 6, 6, 0]} barSize={18} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Average Delays by Month" subtitle="Departure vs Arrival (minutes)">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={monthly} margin={{ top: 4, right: 10, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART.grid} vertical={false} />
              <XAxis dataKey="month" stroke={CHART.axis} fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke={CHART.axis} fontSize={12} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(56,189,248,0.06)' }} />
              <Legend wrapperStyle={{ fontSize: 12, color: CHART.axis }} />
              <Bar dataKey="avgDepDelay" name="Avg Dep Delay" fill={CHART.amber} radius={[4, 4, 0, 0]} barSize={10} />
              <Bar dataKey="avgArrDelay" name="Avg Arr Delay" fill={CHART.sky} radius={[4, 4, 0, 0]} barSize={10} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Quick insight strip */}
      <div className="mt-4 card p-5 animate-fadeIn">
        <div className="flex items-center gap-2 text-accent mb-3">
          <TrendingUp size={18} />
          <h3 className="text-sm font-semibold text-white">Key Insights</h3>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
          <div className="rounded-lg bg-navy-850/60 p-3">
            <p className="text-navy-400 text-xs">On-time performance</p>
            <p className="text-white font-semibold mt-1">{kpis.onTimeRate.toFixed(1)}% of all flights</p>
          </div>
          <div className="rounded-lg bg-navy-850/60 p-3">
            <p className="text-navy-400 text-xs">Cancellation rate</p>
            <p className="text-white font-semibold mt-1">{((kpis.cancelled / kpis.totalFlights) * 100).toFixed(1)}% of all flights</p>
          </div>
          <div className="rounded-lg bg-navy-850/60 p-3">
            <p className="text-navy-400 text-xs">Busiest month</p>
            <p className="text-white font-semibold mt-1">
              {monthly.reduce((a, b) => (b.total > a.total ? b : a)).month} ({fmtNum(monthly.reduce((a, b) => (b.total > a.total ? b : a)).total)} flights)
            </p>
          </div>
          <div className="rounded-lg bg-navy-850/60 p-3">
            <p className="text-navy-400 text-xs">Most flights by airline</p>
            <p className="text-white font-semibold mt-1">{topAirlines[0].airline} ({fmtNum(topAirlines[0].total)})</p>
          </div>
        </div>
      </div>

      <p className="mt-6 text-xs text-navy-500">
        Dataset: {fmtNum(flights.length)} synthetic flight records. This is generated data for academic demonstration and does not represent real flights.
      </p>
    </div>
  );
}
