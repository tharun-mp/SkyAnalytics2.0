import {
  AIRLINES,
  AIRPORTS,
  AIRLINE_CODES,
  CANCELLATION_REASONS,
  type Flight,
  type FlightStatus,
} from './types';

// Deterministic PRNG so the synthetic dataset is identical across reloads.
function mulberry32(seed: number) {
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
const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)];
const randInt = (min: number, max: number) => Math.floor(rand() * (max - min + 1)) + min;
const pad = (n: number, len = 2) => String(n).padStart(len, '0');

const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function formatTime(totalMinutes: number): string {
  const m = ((totalMinutes % 1440) + 1440) % 1440;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}

const RECORD_COUNT = 5200;
const START_YEAR = 2025;

export const flights: Flight[] = (() => {
  const out: Flight[] = [];
  for (let i = 0; i < RECORD_COUNT; i++) {
    const airline = pick(AIRLINES);
    const sourceIdx = randInt(0, AIRPORTS.length - 1);
    let destIdx = randInt(0, AIRPORTS.length - 1);
    while (destIdx === sourceIdx) destIdx = randInt(0, AIRPORTS.length - 1);

    const month = randInt(0, 11);
    const day = randInt(1, MONTH_DAYS[month]);
    const departureDate = `${START_YEAR}-${pad(month + 1)}-${pad(day)}`;

    // Distance roughly correlates with route "size" — give each route a base distance.
    const distanceBase = 400 + ((sourceIdx * 7 + destIdx * 3) % 9) * 240;
    const distance = distanceBase + randInt(-60, 120);

    // Scheduled departure hour biased toward daytime.
    const depHour = randInt(5, 23);
    const depMin = pick([0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]);
    const scheduledDepMin = depHour * 60 + depMin;

    const cruiseMinutes = Math.round(distance / 9 + randInt(-10, 25));
    const flightDuration = Math.max(45, cruiseMinutes);

    // Delay model: weather in winter/summer peaks, evening flights slightly later.
    const seasonal = Math.abs(6 - month) >= 4 ? 1 : 0; // peak winter/summer
    const eveningBias = depHour >= 17 ? 1 : 0;
    const baseDepDelay =
      randInt(0, 18) + seasonal * randInt(0, 35) + eveningBias * randInt(0, 20) + (rand() < 0.18 ? randInt(15, 90) : 0);

    const departureDelay = Math.max(0, Math.round(baseDepDelay));
    // Arrival delay often slightly less than departure (recovered time) but sometimes more.
    const arrivalDelay = Math.max(
      0,
      Math.round(departureDelay + randInt(-15, 25) + (rand() < 0.1 ? randInt(10, 40) : 0)),
    );

    const actualDepMin = scheduledDepMin + departureDelay;
    const actualArrMin = actualDepMin + flightDuration;

    // Status determination.
    let status: FlightStatus;
    let cancellationReason = 'None';
    const cancelRoll = rand();
    if (cancelRoll < 0.07 + seasonal * 0.04) {
      status = 'Cancelled';
      cancellationReason = pick(CANCELLATION_REASONS);
    } else if (departureDelay > 15 || arrivalDelay > 15) {
      status = 'Delayed';
    } else {
      status = 'Completed';
    }

    const flightNumber = `${AIRLINE_CODES[airline]}${randInt(100, 9999)}`;
    const flightId = `F${pad(i + 1, 5)}`;

    out.push({
      flightId,
      airline,
      flightNumber,
      sourceAirport: AIRPORTS[sourceIdx].code,
      destinationAirport: AIRPORTS[destIdx].code,
      departureDate,
      departureTime: formatTime(actualDepMin),
      arrivalTime: status === 'Cancelled' ? '--:--' : formatTime(actualArrMin),
      departureDelay,
      arrivalDelay: status === 'Cancelled' ? 0 : arrivalDelay,
      flightDuration: status === 'Cancelled' ? 0 : flightDuration,
      distance,
      flightStatus: status,
      cancellationReason,
    });
  }
  return out;
})();

export const AIRPORT_LOOKUP: Record<string, { code: string; city: string }> = Object.fromEntries(
  AIRPORTS.map((a) => [a.code, { code: a.code, city: a.city }]),
);
