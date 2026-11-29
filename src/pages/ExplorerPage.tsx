import { useMemo, useState } from 'react';
import { Table2, Search, Download, Filter, RotateCcw } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import { flights, AIRPORT_LOOKUP } from '@/data/dataset';
import { filterFlights, downloadCSV, ALL_AIRLINES, ALL_AIRPORT_CODES, ALL_STATUSES, fmtNum, type FlightFilters } from '@/data/analytics';
import { STATUS_COLOR } from '@/components/chartPalette';

const PAGE_SIZE = 25;

const emptyFilters: FlightFilters = {
  search: '',
  airline: '',
  airport: '',
  dateFrom: '',
  dateTo: '',
  status: '',
};

export default function ExplorerPage() {
  const [filters, setFilters] = useState<FlightFilters>(emptyFilters);
  const [page, setPage] = useState(0);

  const filtered = useMemo(() => filterFlights(flights, filters), [filters]);
  const pageCount = Math.ceil(filtered.length / PAGE_SIZE);
  const safePage = Math.min(page, Math.max(0, pageCount - 1));
  const rows = filtered.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);

  const update = (patch: Partial<FlightFilters>) => {
    setFilters((f) => ({ ...f, ...patch }));
    setPage(0);
  };

  const reset = () => {
    setFilters(emptyFilters);
    setPage(0);
  };

  return (
    <div>
      <PageHeader
        title="Data Explorer"
        description="Search, filter and inspect the full synthetic flight dataset. Download filtered results as CSV."
        icon={<Table2 size={22} />}
        actions={
          <button
            type="button"
            className="btn-primary"
            disabled={filtered.length === 0}
            onClick={() => downloadCSV(filtered, 'filtered_flights.csv')}
          >
            <Download size={16} /> Download CSV ({fmtNum(filtered.length)})
          </button>
        }
      />

      {/* Filter bar */}
      <div className="card p-5 mb-4 animate-fadeIn">
        <div className="flex items-center gap-2 mb-4">
          <Filter size={16} className="text-accent" />
          <h3 className="text-sm font-semibold text-white">Filters</h3>
          <button type="button" onClick={reset} className="btn-ghost !py-1 !px-2 ml-auto text-xs">
            <RotateCcw size={13} /> Reset
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3">
          <div className="xl:col-span-2">
            <label className="label">Search</label>
            <div className="relative">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-navy-400" />
              <input
                className="input pl-9"
                placeholder="Flight ID, number, airport, date..."
                value={filters.search}
                onChange={(e) => update({ search: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="label">Airline</label>
            <select className="input" value={filters.airline} onChange={(e) => update({ airline: e.target.value })}>
              <option value="">All airlines</option>
              {ALL_AIRLINES.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Airport</label>
            <select className="input" value={filters.airport} onChange={(e) => update({ airport: e.target.value })}>
              <option value="">All airports</option>
              {ALL_AIRPORT_CODES.map((c) => (
                <option key={c} value={c}>{c} — {AIRPORT_LOOKUP[c]?.city}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">From date</label>
            <input type="date" className="input" value={filters.dateFrom} onChange={(e) => update({ dateFrom: e.target.value })} />
          </div>
          <div>
            <label className="label">To date</label>
            <input type="date" className="input" value={filters.dateTo} onChange={(e) => update({ dateTo: e.target.value })} />
          </div>
          <div>
            <label className="label">Status</label>
            <select className="input" value={filters.status} onChange={(e) => update({ status: e.target.value })}>
              <option value="">All statuses</option>
              {ALL_STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between text-xs text-navy-400">
          <span>Showing <span className="text-white font-medium">{fmtNum(rows.length)}</span> of <span className="text-white font-medium">{fmtNum(filtered.length)}</span> matching records</span>
          <span>Total dataset: {fmtNum(flights.length)} flights</span>
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-hidden animate-fadeIn">
        <div className="overflow-x-auto scroll-area">
          <table className="w-full text-sm">
            <thead className="bg-navy-850/80 sticky top-0">
              <tr className="text-left text-navy-400 border-b border-navy-700/60">
                <th className="py-3 px-3 font-medium">Flight ID</th>
                <th className="py-3 px-3 font-medium">Airline</th>
                <th className="py-3 px-3 font-medium">Flight No.</th>
                <th className="py-3 px-3 font-medium">Route</th>
                <th className="py-3 px-3 font-medium">Date</th>
                <th className="py-3 px-3 font-medium">Dep / Arr</th>
                <th className="py-3 px-3 font-medium text-right">Dep Delay</th>
                <th className="py-3 px-3 font-medium text-right">Arr Delay</th>
                <th className="py-3 px-3 font-medium text-right">Distance</th>
                <th className="py-3 px-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-navy-400">No records match your filters.</td>
                </tr>
              )}
              {rows.map((r) => (
                <tr key={r.flightId} className="border-b border-navy-800/50 hover:bg-navy-850/40">
                  <td className="py-2.5 px-3 font-mono text-xs text-navy-300">{r.flightId}</td>
                  <td className="py-2.5 px-3 text-navy-100">{r.airline}</td>
                  <td className="py-2.5 px-3 font-mono text-xs text-navy-200">{r.flightNumber}</td>
                  <td className="py-2.5 px-3 text-navy-200">
                    <span className="text-white font-medium">{r.sourceAirport}</span>
                    <span className="text-navy-500 mx-1">→</span>
                    <span className="text-white font-medium">{r.destinationAirport}</span>
                  </td>
                  <td className="py-2.5 px-3 text-navy-300 tabular-nums">{r.departureDate}</td>
                  <td className="py-2.5 px-3 text-navy-300 tabular-nums text-xs">{r.departureTime} / {r.arrivalTime}</td>
                  <td className={`py-2.5 px-3 text-right tabular-nums ${r.departureDelay > 15 ? 'text-accent-amber' : 'text-navy-200'}`}>{r.departureDelay}m</td>
                  <td className={`py-2.5 px-3 text-right tabular-nums ${r.arrivalDelay > 15 ? 'text-accent-amber' : 'text-navy-200'}`}>{r.flightStatus === 'Cancelled' ? '—' : `${r.arrivalDelay}m`}</td>
                  <td className="py-2.5 px-3 text-right text-navy-200 tabular-nums">{fmtNum(r.distance)} mi</td>
                  <td className="py-2.5 px-3">
                    <span className="badge" style={{ background: `${STATUS_COLOR[r.flightStatus]}22`, color: STATUS_COLOR[r.flightStatus] }}>
                      {r.flightStatus}
                    </span>
                    {r.flightStatus === 'Cancelled' && (
                      <span className="block text-[10px] text-navy-500 mt-0.5">{r.cancellationReason}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {pageCount > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-navy-700/50 text-sm">
            <span className="text-navy-400 text-xs">Page {safePage + 1} of {pageCount}</span>
            <div className="flex gap-2">
              <button className="btn-ghost !py-1.5 !px-3 text-xs" disabled={safePage === 0} onClick={() => setPage(safePage - 1)}>Previous</button>
              <button className="btn-ghost !py-1.5 !px-3 text-xs" disabled={safePage >= pageCount - 1} onClick={() => setPage(safePage + 1)}>Next</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
