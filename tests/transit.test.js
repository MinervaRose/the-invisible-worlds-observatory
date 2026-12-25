import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CONFIG, generateTimeSeries, idealFluxAt, occultedArea,
  orbitalRadiusStellarRadii, orbitGeometry,
} from '../src/science/transit.js';

const near = (actual, expected, tolerance = 1e-12) => {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} should be within ${tolerance} of ${expected}`);
};

test('zero-radius control has unit flux at every sampled phase', () => {
  for (let i = 0; i <= 80; i += 1) {
    assert.equal(idealFluxAt(i / 10, 0, 4).flux, 1);
  }
});

test('central transit depth equals squared radius ratio', () => {
  near(idealFluxAt(1.25, 0.1, 4).flux, 0.99);
  near(idealFluxAt(1.25, 0.2, 4).flux, 0.96);
  assert.equal(idealFluxAt(1.25, 0.1, 4).geometry.fullOverlap, true);
});

test('planet behind the star has unit flux', () => {
  const result = idealFluxAt(3.25, 0.2, 4);
  assert.equal(result.geometry.foreground, false);
  assert.equal(result.flux, 1);
});

test('foreground planet beyond external contact does not dim star', () => {
  const result = idealFluxAt(1.25 + 0.20, 0.1, 4);
  assert.equal(result.geometry.foreground, true);
  assert.ok(result.geometry.projectedSeparation > 1.1);
  assert.equal(result.flux, 1);
  assert.equal(result.geometry.anyOverlap, false);
});

test('overlap branches, partial flux, and both contact boundaries', () => {
  const k = 0.1;
  near(occultedArea(0, k), Math.PI * 0.01);
  near(occultedArea(0.9, k), Math.PI * 0.01);
  assert.equal(occultedArea(1.1, k), 0);
  const partial = occultedArea(1, k);
  assert.ok(partial > 0 && partial < Math.PI * 0.01);
  const partialFlux = 1 - partial / Math.PI;
  assert.ok(partialFlux > 0.99 && partialFlux < 1);
  for (const contact of [0.9, 1.1]) {
    const left = occultedArea(contact - 1e-8, k);
    const right = occultedArea(contact + 1e-8, k);
    assert.ok(Number.isFinite(left) && Number.isFinite(right));
    assert.ok(left >= 0 && left <= Math.PI * k * k);
    assert.ok(right >= 0 && right <= Math.PI * k * k);
    near(left, right, 1e-7);
  }
  assert.equal(occultedArea(0, 0), 0);
});

test('a timed foreground ingress gives intermediate ideal flux', () => {
  const k = 0.1;
  const periodDays = 4;
  // Choose the time for projected separation exactly one stellar radius.
  const offsetDays = Math.asin(1 / orbitalRadiusStellarRadii(periodDays)) * periodDays / (2 * Math.PI);
  const result = idealFluxAt(1.25 + offsetDays, k, periodDays);
  assert.equal(result.geometry.foreground, true);
  assert.equal(result.geometry.anyOverlap, true);
  assert.equal(result.geometry.fullOverlap, false);
  assert.ok(result.flux > 0.99 && result.flux < 1);
});

test('transit geometry repeats after whole periods', () => {
  const initial = orbitGeometry(1.25, 4.5, 1.25);
  for (let cycle = 1; cycle <= 4; cycle += 1) {
    const repeated = orbitGeometry(1.25 + cycle * 4.5, 4.5, 1.25);
    near(repeated.projectedSeparation, initial.projectedSeparation);
    assert.equal(repeated.foreground, true);
    near(idealFluxAt(1.25 + cycle * 4.5, 0.1, 4.5).flux, 0.99);
  }
});

test('Kepler scaling and absolute solar-like orbital scale', () => {
  const a2 = orbitalRadiusStellarRadii(2);
  const a8 = orbitalRadiusStellarRadii(8);
  near(a8 / a2, Math.cbrt(16));
  // Four-day orbit: about 0.049 AU, or 10.6 solar radii.
  near(orbitalRadiusStellarRadii(4), 10.6, 0.1);
});

test('default series has inclusive endpoint, chronological days, and no noise', () => {
  const { observations, groundTruth } = generateTimeSeries();
  assert.equal(observations.length, 2881);
  assert.equal(groundTruth.length, observations.length);
  assert.equal(observations[0].timeDays, 0);
  assert.equal(observations.at(-1).timeDays, 20);
  near(observations[1].timeDays, 10 / 1440);
  for (let i = 0; i < observations.length; i += 1) {
    if (i > 0) assert.ok(observations[i].timeDays > observations[i - 1].timeDays);
    assert.equal(observations[i].flux, groundTruth[i].idealFlux);
    assert.ok(groundTruth[i].idealFlux >= 0 && groundTruth[i].idealFlux <= 1);
  }
  assert.ok(!('geometry' in observations[0]));
  assert.ok('geometry' in groundTruth[0]);
});

test('off-cadence endpoint is excluded', () => {
  const series = generateTimeSeries({ ...DEFAULT_CONFIG, endDays: 1, cadenceMinutes: 100 });
  assert.equal(series.observations.length, 15);
  assert.ok(series.observations.at(-1).timeDays < 1);
});

test('invalid configurations and geometry inputs are rejected', () => {
  const invalid = [
    { radiusRatio: -0.01 }, { radiusRatio: 0.01 }, { radiusRatio: 0.21 },
    { radiusRatio: NaN }, { periodDays: 0 }, { periodDays: 9 },
    { noisePpm: -1 }, { noisePpm: 5001 }, { seed: -1 },
    { seed: 1.5 }, { seed: 0x100000000 }, { cadenceMinutes: 0 },
    { cadenceMinutes: 1e-9 }, { endDays: 0 }, { endDays: Infinity },
  ];
  for (const change of invalid) {
    assert.throws(() => generateTimeSeries({ ...DEFAULT_CONFIG, ...change }), RangeError, JSON.stringify(change));
  }
  assert.throws(() => occultedArea(-0.1, 0.1), RangeError);
  assert.throws(() => orbitGeometry(NaN, 4), RangeError);
});
