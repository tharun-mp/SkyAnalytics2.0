/**
 * Automated verification of frontend dataset parity, analytics calculations,
 * filtering, CSV export, and in-browser ML training/evaluation/prediction.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createServer } from 'vite';

const root = resolve('.');
const vite = await createServer({
  root,
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'silent',
});

try {
  const { flights } = await vite.ssrLoadModule('/src/data/dataset.ts');
  const {
    computeKpis,
    airlineStats,
    monthlyStats,
    airportStats,
    statusBreakdown,
    cancellationReasonStats,
    filterFlights,
    toCSV,
  } = await vite.ssrLoadModule('/src/data/analytics.ts');
  const {
    buildSamples,
    splitSamples,
    trainModel,
    evaluate,
    predict,
    featureImportance,
    CLASSES,
  } = await vite.ssrLoadModule('/src/data/model.ts');

  // 1. Verify dataset size and exact CSV parity
  assert.equal(flights.length, 5200, 'Expected 5,200 flights in src/data/dataset.ts');

  const csvPath = resolve(root, 'backend/data/airline_flights.csv');
  const csvLines = readFileSync(csvPath, 'utf8').trimEnd().split('\n');
  assert.equal(csvLines.length, 5201, 'Expected header + 5,200 CSV rows');

  for (let i = 0; i < flights.length; i++) {
    const f = flights[i];
    const cols = csvLines[i + 1].split(',');
    assert.equal(cols[0], f.flightId, `Row ${i} flightId mismatch`);
    assert.equal(cols[1], f.airline, `Row ${i} airline mismatch`);
    assert.equal(cols[2], f.flightNumber, `Row ${i} flightNumber mismatch`);
    assert.equal(cols[3], f.sourceAirport, `Row ${i} sourceAirport mismatch`);
    assert.equal(cols[4], f.destinationAirport, `Row ${i} destinationAirport mismatch`);
    assert.equal(cols[5], f.departureDate, `Row ${i} departureDate mismatch`);
    assert.equal(cols[6], f.departureTime, `Row ${i} departureTime mismatch`);
    assert.equal(cols[7], f.arrivalTime, `Row ${i} arrivalTime mismatch`);
    assert.equal(Number(cols[8]), f.departureDelay, `Row ${i} departureDelay mismatch`);
    assert.equal(Number(cols[9]), f.arrivalDelay, `Row ${i} arrivalDelay mismatch`);
    assert.equal(Number(cols[10]), f.flightDuration, `Row ${i} flightDuration mismatch`);
    assert.equal(Number(cols[11]), f.distance, `Row ${i} distance mismatch`);
    assert.equal(cols[12], f.flightStatus, `Row ${i} flightStatus mismatch`);
    assert.equal(cols[13], f.cancellationReason, `Row ${i} cancellationReason mismatch`);
  }

  // 2. Verify KPIs and analytical breakdowns
  const kpis = computeKpis(flights);
  assert.equal(kpis.totalFlights, 5200);
  assert.equal(kpis.totalAirlines, 8);
  assert.equal(kpis.totalAirports, 12);
  assert.equal(kpis.completed + kpis.delayed + kpis.cancelled, 5200);

  const airlines = airlineStats(flights);
  assert.equal(airlines.length, 8);
  assert.equal(airlines.reduce((s, a) => s + a.total, 0), 5200);

  const monthly = monthlyStats(flights);
  assert.equal(monthly.length, 12);
  assert.equal(monthly.reduce((s, m) => s + m.total, 0), 5200);

  // Verify airportStats averages divide by operated departures/arrivals, not total
  const airports = airportStats(flights);
  assert.equal(airports.length, 12);
  for (const ap of airports) {
    const depOps = flights.filter((f) => f.sourceAirport === ap.code && f.flightStatus !== 'Cancelled');
    const expectedDepAvg = depOps.reduce((s, f) => s + f.departureDelay, 0) / depOps.length;
    assert.ok(Math.abs(ap.avgDepDelay - expectedDepAvg) < 1e-9, `Airport ${ap.code} avgDepDelay mismatch`);
  }

  const statuses = statusBreakdown(flights);
  assert.equal(statuses.reduce((s, x) => s + x.count, 0), 5200);
  const reasons = cancellationReasonStats(flights);
  assert.equal(reasons.reduce((s, x) => s + x.count, 0), kpis.cancelled);

  // 3. Verify filtering & CSV serialization
  const filtered = filterFlights(flights, {
    search: '',
    airline: 'SkyJet Airways',
    airport: 'JFK',
    dateFrom: '2025-01-01',
    dateTo: '2025-06-30',
    status: 'Delayed',
  });
  assert.ok(filtered.length > 0, 'Expected non-empty filtered subset');
  for (const r of filtered) {
    assert.equal(r.airline, 'SkyJet Airways');
    assert.ok(r.sourceAirport === 'JFK' || r.destinationAirport === 'JFK');
    assert.equal(r.flightStatus, 'Delayed');
    assert.ok(r.departureDate >= '2025-01-01' && r.departureDate <= '2025-06-30');
  }
  const csvOut = toCSV(filtered);
  assert.equal(csvOut.split('\n').length, filtered.length + 1);

  // 4. Verify in-browser ML pipeline
  const samples = buildSamples();
  assert.equal(samples.length, 5200);
  const { train, test } = splitSamples(samples, 0.2, 42);
  assert.equal(train.length + test.length, 5200);
  const model = trainModel(train, 140, 0.3, 0.001);
  const metrics = evaluate(model, test);
  assert.ok(metrics.accuracy > 0.4 && metrics.accuracy <= 1.0, `Unexpected accuracy: ${metrics.accuracy}`);
  assert.equal(metrics.confusion.flat().reduce((a, b) => a + b, 0), test.length);
  const imp = featureImportance(model);
  assert.equal(imp.length, 6);
  const pred = predict(model, {
    airlineIdx: 0,
    sourceIdx: 0,
    destIdx: 1,
    hour: 19,
    month: 0,
    distance: 2475,
  });
  assert.ok(pred.predicted >= 0 && pred.predicted < CLASSES.length);
  const probSum = pred.probs.reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(probSum - 1) < 1e-6);

  console.log('ALL FRONTEND DATA, ANALYTICS, CSV & ML CHECKS PASSED:', {
    totalFlights: kpis.totalFlights,
    completed: kpis.completed,
    delayed: kpis.delayed,
    cancelled: kpis.cancelled,
    filteredSampleCount: filtered.length,
    inBrowserMlAccuracy: Number((metrics.accuracy * 100).toFixed(2)),
    inBrowserMacroF1: Number(metrics.macroF1.toFixed(3)),
  });
} finally {
  await vite.close();
}
