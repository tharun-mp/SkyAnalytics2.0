import { useMemo } from 'react';
import { Building2, PlaneTakeoff, PlaneLanding } from 'lucide-react';
import {
  BarChart,
  Bar,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import ChartCard from '@/components/ChartCard';
import PageHeader from '@/components/PageHeader';
import KpiCard from '@/components/KpiCard';
import { CHART } from '@/components/chartPalette';
import { airportStats, fmtNum, fmtMins } from '@/data/analytics';
import { AIRPORT_LOOKUP } from '@/data/dataset';

const tooltipStyle = {
  backgroundColor: '#0b1426',
  border: '1px solid #1b2f52',
  borderRadius: '0.75rem',
  color: '#d3e0f5',
  fontSize: '12px',
};

export default function AirportsPage() {
  const stats = useMemo(() => airportStats(), []);
  const topSources = useMemo(() => [...stats].sort((a, b) => b.departures - a.departures).slice(0, 10), [stats]);
  const topDestinations = useMemo(() => [...stats].sort((a, b) => b.arrivals - a.arrivals).slice(0, 10), [stats]);
  const traffic = useMemo(() => [...stats].sort((a, b) => b.totalTraffic - a.totalTraffic), [stats]);
  const delayScatter = useMemo(
    () => stats.map((s) => ({ code: s.code, city: s.city, dep: Number(s.avgDepDelay.toFixed(1)), arr: Number(s.avgArrDelay.toFixed(1)), traffic: s.totalTraffic })),
    [stats],
  );

  const busiest = traffic[0];

  return (
    <div>
      <PageHeader
        title="Airport Analysis"
        description="Busiest source & destination airports, traffic volume and airport-wise average delays."
        icon={<Building2 size={22} />}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Airports Tracked" value={stats.length} icon={<Building2 size={20} />} accent="navy" sub="Major U.S. hubs" />
        <KpiCard label="Busiest Airport" value={busiest.code} icon={<PlaneTakeoff size={20} />} accent="sky" sub={`${busiest.city} · ${fmtNum(busiest.totalTraffic)} ops`} />
        <KpiCard label="Top Source" value={topSources[0].code} icon={<PlaneTakeoff size={20} />} accent="teal" sub={`${fmtNum(topSources[0].departures)} departures`} />
        <KpiCard label="Top Destination" value={topDestinations[0].code} icon={<PlaneLanding size={20} />} accent="amber" sub={`${fmtNum(topDestinations[0].arrivals)} arrivals`} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 mt-4">
        <ChartCard title="Top 10 Busiest Source Airports" subtitle="By departures">
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={topSources} layout="vertical" margin={{ top: 4, right: 20, left: 10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART.grid} horizontal={false} />
              <XAxis type="number" stroke={CHART.axis} fontSize={12} tickLine={false} axisLine={false} />
              <YAxis type="category" dataKey="code" stroke={CHART.axis} fontSize={12} tickLine={false} axisLine={false} width={44} />
              <Tooltip
                contentStyle={tooltipStyle}
                cursor={{ fill: 'rgba(56,189,248,0.06)' }}
                formatter={(v, _n, p) => [`${fmtNum(Number(v ?? 0))} departures`, (p?.payload as { city?: string } | undefined)?.city ?? '']}
              />
              <Bar dataKey="departures" name="Departures" radius={[0, 6, 6, 0]} barSize={16}>
                {topSources.map((_, i) => (
                  <Cell key={i} fill={CHART.palette[i % CHART.palette.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Top 10 Busiest Destination Airports" subtitle="By arrivals">
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={topDestinations} layout="vertical" margin={{ top: 4, right: 20, left: 10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART.grid} horizontal={false} />
              <XAxis type="number" stroke={CHART.axis} fontSize={12} tickLine={false} axisLine={false} />
              <YAxis type="category" dataKey="code" stroke={CHART.axis} fontSize={12} tickLine={false} axisLine={false} width={44} />
              <Tooltip
                contentStyle={tooltipStyle}
                cursor={{ fill: 'rgba(56,189,248,0.06)' }}
                formatter={(v, _n, p) => [`${fmtNum(Number(v ?? 0))} arrivals`, (p?.payload as { city?: string } | undefined)?.city ?? '']}
              />
              <Bar dataKey="arrivals" name="Arrivals" radius={[0, 6, 6, 0]} barSize={16}>
                {topDestinations.map((_, i) => (
                  <Cell key={i} fill={CHART.palette[(i + 2) % CHART.palette.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 mt-4">
        <ChartCard title="Airport Traffic Volume" subtitle="Departures + Arrivals per airport">
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={traffic} margin={{ top: 8, right: 10, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART.grid} vertical={false} />
              <XAxis dataKey="code" stroke={CHART.axis} fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke={CHART.axis} fontSize={12} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(56,189,248,0.06)' }} formatter={(v) => [`${fmtNum(Number(v ?? 0))} ops`, 'Traffic']} />
              <Bar dataKey="totalTraffic" name="Total Traffic" fill={CHART.sky} radius={[4, 4, 0, 0]} barSize={22} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Avg Departure vs Arrival Delay" subtitle="Each point is an airport">
          <ResponsiveContainer width="100%" height={300}>
            <ScatterChart margin={{ top: 8, right: 10, left: -12, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART.grid} />
              <XAxis type="number" dataKey="dep" name="Avg Dep Delay" stroke={CHART.axis} fontSize={12} tickLine={false} axisLine={false} unit="m" />
              <YAxis type="number" dataKey="arr" name="Avg Arr Delay" stroke={CHART.axis} fontSize={12} tickLine={false} axisLine={false} unit="m" />
              <Tooltip
                contentStyle={tooltipStyle}
                cursor={{ strokeDasharray: '3 3', stroke: CHART.grid }}
                formatter={(v, n) => [fmtMins(Number(v ?? 0)), String(n ?? '')]}
                labelFormatter={(_, p) => {
                  const pt = p?.[0]?.payload as { code?: string; city?: string } | undefined;
                  return pt?.code ? `${pt.code} · ${pt.city ?? ''}` : '';
                }}
              />
              <Scatter data={delayScatter} fill={CHART.teal} />
            </ScatterChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Airport table */}
      <div className="mt-4 card p-5 animate-fadeIn">
        <h3 className="text-sm font-semibold text-white mb-4">Airport Statistics</h3>
        <div className="overflow-x-auto scroll-area">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-navy-400 border-b border-navy-700/60">
                <th className="py-2.5 px-3 font-medium">Code</th>
                <th className="py-2.5 px-3 font-medium">City</th>
                <th className="py-2.5 px-3 font-medium text-right">Departures</th>
                <th className="py-2.5 px-3 font-medium text-right">Arrivals</th>
                <th className="py-2.5 px-3 font-medium text-right">Total Traffic</th>
                <th className="py-2.5 px-3 font-medium text-right">Avg Dep Delay</th>
                <th className="py-2.5 px-3 font-medium text-right">Avg Arr Delay</th>
              </tr>
            </thead>
            <tbody>
              {traffic.map((s) => (
                <tr key={s.code} className="border-b border-navy-800/50 hover:bg-navy-850/40">
                  <td className="py-2.5 px-3 font-semibold text-white">{s.code}</td>
                  <td className="py-2.5 px-3 text-navy-200">{AIRPORT_LOOKUP[s.code]?.city ?? s.city}</td>
                  <td className="py-2.5 px-3 text-right text-navy-100 tabular-nums">{fmtNum(s.departures)}</td>
                  <td className="py-2.5 px-3 text-right text-navy-100 tabular-nums">{fmtNum(s.arrivals)}</td>
                  <td className="py-2.5 px-3 text-right text-accent tabular-nums font-medium">{fmtNum(s.totalTraffic)}</td>
                  <td className="py-2.5 px-3 text-right text-accent-amber tabular-nums">{fmtMins(s.avgDepDelay)}</td>
                  <td className="py-2.5 px-3 text-right text-accent-sky tabular-nums">{fmtMins(s.avgArrDelay)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
