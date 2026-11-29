#!/usr/bin/env node
// Generates backend/data/airline_flights.csv (5,200 synthetic records).
// Mirrors src/data/dataset.ts exactly so the CSV shipped to MySQL matches the dashboard.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const AIRLINES = ['SkyJet Airways', 'Oceanic Air', 'Pinnacle Air', 'Crestline Airlines', 'Meridian Air', 'Aurora Airlines', 'VistaJet Express', 'Summit Airways'];
const AIRPORTS = ['JFK', 'LAX', 'ORD', 'ATL', 'DFW', 'DEN', 'SFO', 'SEA', 'MIA', 'BOS', 'PHX', 'IAH'];
const REASONS = ['Weather', 'Technical Issue', 'Air Traffic Control', 'Crew Shortage', 'Security'];
const CODES = { 'SkyJet Airways': 'SJ', 'Oceanic Air': 'OA', 'Pinnacle Air': 'PA', 'Crestline Airlines': 'CA', 'Meridian Air': 'MA', 'Aurora Airlines': 'AA', 'VistaJet Express': 'VJ', 'Summit Airways': 'SA' };

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(20260228);
const pick = (a) => a[Math.floor(rand() * a.length)];
const randInt = (mi, ma) => Math.floor(rand() * (ma - mi + 1)) + mi;
const pad = (n, l = 2) => String(n).padStart(l, '0');
const fmt = (m) => {
  const x = ((m % 1440) + 1440) % 1440;
  return `${pad(Math.floor(x / 60))}:${pad(x % 60)}`;
};

const MD = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const N = 5200;
const YEAR = 2025;
const rows = [];
const seenIds = new Set();

for (let i = 0; i < N; i++) {
  const airline = pick(AIRLINES);
  const s = randInt(0, AIRPORTS.length - 1);
  let d = randInt(0, AIRPORTS.length - 1);
  while (d === s) d = randInt(0, AIRPORTS.length - 1);

  const m = randInt(0, 11);
  const day = randInt(1, MD[m]);
  const date = `${YEAR}-${pad(m + 1)}-${pad(day)}`;

  const distBase = 400 + ((s * 7 + d * 3) % 9) * 240;
  const distance = distBase + randInt(-60, 120);

  // Match src/data/dataset.ts PRNG call order: depH/depM before cruise duration.
  const depH = randInt(5, 23);
  const depM = pick([0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]);
  const sched = depH * 60 + depM;

  const dur = Math.max(45, Math.round(distance / 9 + randInt(-10, 25)));

  const seasonal = Math.abs(6 - m) >= 4 ? 1 : 0;
  const eve = depH >= 17 ? 1 : 0;
  const depDelay = Math.max(
    0,
    Math.round(randInt(0, 18) + seasonal * randInt(0, 35) + eve * randInt(0, 20) + (rand() < 0.18 ? randInt(15, 90) : 0)),
  );
  const arrDelay = Math.max(0, Math.round(depDelay + randInt(-15, 25) + (rand() < 0.1 ? randInt(10, 40) : 0)));

  const ad = sched + depDelay;
  const aa = ad + dur;

  let status;
  let reason = 'None';
  if (rand() < 0.07 + seasonal * 0.04) {
    status = 'Cancelled';
    reason = pick(REASONS);
  } else if (depDelay > 15 || arrDelay > 15) {
    status = 'Delayed';
  } else {
    status = 'Completed';
  }

  const flightNumber = `${CODES[airline]}${randInt(100, 9999)}`;
  const flightId = `F${pad(i + 1, 5)}`;

  if (seenIds.has(flightId)) {
    throw new Error(`Duplicate flight_id generated: ${flightId}`);
  }
  seenIds.add(flightId);

  rows.push([
    flightId,
    airline,
    flightNumber,
    AIRPORTS[s],
    AIRPORTS[d],
    date,
    fmt(ad),
    status === 'Cancelled' ? '--:--' : fmt(aa),
    depDelay,
    status === 'Cancelled' ? 0 : arrDelay,
    status === 'Cancelled' ? 0 : dur,
    distance,
    status,
    reason,
  ]);
}

const header = [
  'flight_id',
  'airline',
  'flight_number',
  'source_airport',
  'destination_airport',
  'departure_date',
  'departure_time',
  'arrival_time',
  'departure_delay',
  'arrival_delay',
  'flight_duration',
  'distance',
  'flight_status',
  'cancellation_reason',
];
const esc = (v) => {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = [header.join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');

const outPath = resolve(dirname(fileURLToPath(import.meta.url)), 'airline_flights.csv');
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, `${csv}\n`, 'utf8');
console.log(`Wrote ${rows.length} rows to ${outPath}`);
