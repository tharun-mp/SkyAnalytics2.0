import { flights } from './dataset';
import { AIRLINES, AIRPORTS } from './types';
import type { Flight, FlightStatus } from './types';

export interface Kpis {
  totalFlights: number;
  totalAirlines: number;
  totalAirports: number;
  completed: number;
  delayed: number;
  cancelled: number;
  avgDepartureDelay: number;
  avgArrivalDelay: number;
  onTimeRate: number;
}

export function computeKpis(rows: Flight[] = flights): Kpis {
  const completed = rows.filter((r) => r.flightStatus === 'Completed').length;
  const delayed = rows.filter((r) => r.flightStatus === 'Delayed').length;
  const cancelled = rows.filter((r) => r.flightStatus === 'Cancelled').length;
  const operated = rows.filter((r) => r.flightStatus !== 'Cancelled');
  const avgDepartureDelay = operated.length
    ? operated.reduce((s, r) => s + r.departureDelay, 0) / operated.length
    : 0;
  const avgArrivalDelay = operated.length
    ? operated.reduce((s, r) => s + r.arrivalDelay, 0) / operated.length
    : 0;
  return {
    totalFlights: rows.length,
    totalAirlines: new Set(rows.map((r) => r.airline)).size,
    totalAirports: new Set([...rows.map((r) => r.sourceAirport), ...rows.map((r) => r.destinationAirport)]).size,
    completed,
    delayed,
    cancelled,
    avgDepartureDelay,
    avgArrivalDelay,
    onTimeRate: rows.length ? (completed / rows.length) * 100 : 0,
  };
}

export interface AirlineStat {
  airline: string;
  total: number;
  completed: number;
  delayed: number;
  cancelled: number;
  avgDepDelay: number;
  avgArrDelay: number;
  cancellationPct: number;
  onTimeRate: number;
  avgDistance: number;
}

export function airlineStats(rows: Flight[] = flights): AirlineStat[] {
  const map = new Map<string, Flight[]>();
  for (const r of rows) {
    if (!map.has(r.airline)) map.set(r.airline, []);
    map.get(r.airline)!.push(r);
  }
  return AIRLINES.map((airline) => {
    const list = map.get(airline) ?? [];
    const total = list.length;
    const completed = list.filter((r) => r.flightStatus === 'Completed').length;
    const delayed = list.filter((r) => r.flightStatus === 'Delayed').length;
    const cancelled = list.filter((r) => r.flightStatus === 'Cancelled').length;
    const operated = list.filter((r) => r.flightStatus !== 'Cancelled');
    const avgDepDelay = operated.length ? operated.reduce((s, r) => s + r.departureDelay, 0) / operated.length : 0;
    const avgArrDelay = operated.length ? operated.reduce((s, r) => s + r.arrivalDelay, 0) / operated.length : 0;
    return {
      airline,
      total,
      completed,
      delayed,
      cancelled,
      avgDepDelay,
      avgArrDelay,
      cancellationPct: total ? (cancelled / total) * 100 : 0,
      onTimeRate: total ? (completed / total) * 100 : 0,
      avgDistance: operated.length ? operated.reduce((s, r) => s + r.distance, 0) / operated.length : 0,
    };
  }).sort((a, b) => b.total - a.total);
}

export const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function monthOf(row: Flight) {
  return Number(row.departureDate.slice(5, 7)) - 1;
}

export interface MonthlyStat {
  month: string;
  monthIndex: number;
  total: number;
  completed: number;
  delayed: number;
  cancelled: number;
  avgDepDelay: number;
  avgArrDelay: number;
}

export function monthlyStats(rows: Flight[] = flights): MonthlyStat[] {
  const buckets = Array.from({ length: 12 }, (_, i) => ({
    monthIndex: i,
    month: MONTH_LABELS[i],
    total: 0,
    completed: 0,
    delayed: 0,
    cancelled: 0,
    depSum: 0,
    arrSum: 0,
    operated: 0,
  }));
  for (const r of rows) {
    const m = monthOf(r);
    const b = buckets[m];
    b.total++;
    if (r.flightStatus === 'Completed') b.completed++;
    else if (r.flightStatus === 'Delayed') b.delayed++;
    else b.cancelled++;
    if (r.flightStatus !== 'Cancelled') {
      b.depSum += r.departureDelay;
      b.arrSum += r.arrivalDelay;
      b.operated++;
    }
  }
  return buckets.map((b) => ({
    ...b,
    avgDepDelay: b.operated ? b.depSum / b.operated : 0,
    avgArrDelay: b.operated ? b.arrSum / b.operated : 0,
  }));
}

export interface AirportStat {
  code: string;
  city: string;
  departures: number;
  arrivals: number;
  totalTraffic: number;
  avgDepDelay: number;
  avgArrDelay: number;
}

export function airportStats(rows: Flight[] = flights): AirportStat[] {
  const map = new Map<
    string,
    { dep: number; arr: number; depSum: number; arrSum: number; depOperated: number; arrOperated: number }
  >();
  for (const a of AIRPORTS) {
    map.set(a.code, { dep: 0, arr: 0, depSum: 0, arrSum: 0, depOperated: 0, arrOperated: 0 });
  }
  for (const r of rows) {
    const s = map.get(r.sourceAirport);
    if (s) {
      s.dep++;
      if (r.flightStatus !== 'Cancelled') {
        s.depSum += r.departureDelay;
        s.depOperated++;
      }
    }
    const d = map.get(r.destinationAirport);
    if (d) {
      d.arr++;
      if (r.flightStatus !== 'Cancelled') {
        d.arrSum += r.arrivalDelay;
        d.arrOperated++;
      }
    }
  }
  return AIRPORTS.map((a) => {
    const v = map.get(a.code)!;
    return {
      code: a.code,
      city: a.city,
      departures: v.dep,
      arrivals: v.arr,
      totalTraffic: v.dep + v.arr,
      avgDepDelay: v.depOperated ? v.depSum / v.depOperated : 0,
      avgArrDelay: v.arrOperated ? v.arrSum / v.arrOperated : 0,
    };
  });
}

export interface StatusBreakdown {
  status: FlightStatus;
  count: number;
  pct: number;
}

export function statusBreakdown(rows: Flight[] = flights): StatusBreakdown[] {
  const statuses: FlightStatus[] = ['Completed', 'Delayed', 'Cancelled'];
  return statuses.map((status) => {
    const count = rows.filter((r) => r.flightStatus === status).length;
    return { status, count, pct: rows.length ? (count / rows.length) * 100 : 0 };
  });
}

export interface CancellationReasonStat {
  reason: string;
  count: number;
  pct: number;
}

export function cancellationReasonStats(rows: Flight[] = flights): CancellationReasonStat[] {
  const cancelled = rows.filter((r) => r.flightStatus === 'Cancelled');
  const map = new Map<string, number>();
  for (const r of cancelled) {
    map.set(r.cancellationReason, (map.get(r.cancellationReason) ?? 0) + 1);
  }
  return Array.from(map.entries())
    .map(([reason, count]) => ({ reason, count, pct: cancelled.length ? (count / cancelled.length) * 100 : 0 }))
    .sort((a, b) => b.count - a.count);
}

// Hour-of-day delay trend
export function hourlyDelayTrend(rows: Flight[] = flights) {
  const buckets = Array.from({ length: 24 }, (_, h) => ({ hour: h, label: `${pad(h)}:00`, sum: 0, count: 0 }));
  for (const r of rows) {
    if (r.flightStatus === 'Cancelled') continue;
    const h = Number(r.departureTime.slice(0, 2));
    const b = buckets[h];
    b.sum += r.departureDelay;
    b.count++;
  }
  return buckets.map((b) => ({ hour: b.hour, label: b.label, avgDepDelay: b.count ? b.sum / b.count : 0 }));
}

const pad = (n: number, len = 2) => String(n).padStart(len, '0');

// CSV export
export function toCSV(rows: Flight[]): string {
  const headers: (keyof Flight)[] = [
    'flightId',
    'airline',
    'flightNumber',
    'sourceAirport',
    'destinationAirport',
    'departureDate',
    'departureTime',
    'arrivalTime',
    'departureDelay',
    'arrivalDelay',
    'flightDuration',
    'distance',
    'flightStatus',
    'cancellationReason',
  ];
  const escape = (v: string | number) => {
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [headers.join(',')];
  for (const r of rows) {
    lines.push(headers.map((h) => escape(r[h])).join(','));
  }
  return lines.join('\n');
}

export function downloadCSV(rows: Flight[], filename = 'airline_flights.csv') {
  const csv = toCSV(rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// Filters for the data explorer
export interface FlightFilters {
  search: string;
  airline: string;
  airport: string;
  dateFrom: string;
  dateTo: string;
  status: string;
}

export function filterFlights(rows: Flight[], f: FlightFilters): Flight[] {
  const q = f.search.trim().toLowerCase();
  return rows.filter((r) => {
    if (f.airline && r.airline !== f.airline) return false;
    if (f.airport && r.sourceAirport !== f.airport && r.destinationAirport !== f.airport) return false;
    if (f.status && r.flightStatus !== f.status) return false;
    if (f.dateFrom && r.departureDate < f.dateFrom) return false;
    if (f.dateTo && r.departureDate > f.dateTo) return false;
    if (q) {
      const hay = `${r.flightId} ${r.airline} ${r.flightNumber} ${r.sourceAirport} ${r.destinationAirport} ${r.departureDate}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export const ALL_AIRLINES = AIRLINES as readonly string[];
export const ALL_AIRPORT_CODES = AIRPORTS.map((a) => a.code) as readonly string[];
export const ALL_STATUSES: FlightStatus[] = ['Completed', 'Delayed', 'Cancelled'];

export function fmtMins(mins: number): string {
  if (mins <= 0) return '0m';
  const h = Math.floor(mins / 60);
  const m = Math.round(mins % 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function fmtNum(n: number, digits = 0): string {
  return n.toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}
