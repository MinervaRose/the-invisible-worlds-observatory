import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MYSTERY_CONFIG, compareHypothesis, createMysterySeries,
  nearestObservedTransitCenter, presentationSeries, radiusRatioFromDepthPercent, validateHypothesis,
} from '../src/ui/investigation.js';
import { plotFluxDomain } from '../src/ui/data.js';

test('percent to fraction conversion and learner radius inference', () => {
  assert.ok(Math.abs(radiusRatioFromDepthPercent(0.5625) - 0.075) < 1e-14);
  assert.ok(Math.abs(radiusRatioFromDepthPercent(1) - 0.1) < 1e-14);
  assert.equal(validateHypothesis({ kind: 'estimate', depthPercent: 0.5625, periodDays: 4.5 }).radiusRatio, 0.075);
});

test('reveal selects the closest observed transit center and clamps to the window', () => {
  assert.equal(nearestObservedTransitCenter(10), 10.25);
  assert.equal(nearestObservedTransitCenter(5.5), 5.75);
  assert.equal(nearestObservedTransitCenter(0), 1.25);
  assert.equal(nearestObservedTransitCenter(20), 19.25);
  assert.throws(() => nearestObservedTransitCenter(1, { ...MYSTERY_CONFIG, startDays: 2, endDays: 3 }), RangeError);
});

test('hypothesis validation rejects missing, nonfinite, and out-of-range values', () => {
  for (const hypothesis of [
    { kind: 'estimate', depthPercent: NaN, periodDays: 4 },
    { kind: 'estimate', depthPercent: 0, periodDays: 4 },
    { kind: 'estimate', depthPercent: 11, periodDays: 4 },
    { kind: 'estimate', depthPercent: 1, periodDays: 0 },
    { kind: 'estimate', depthPercent: 1, periodDays: Infinity },
    { kind: 'estimate', depthPercent: 1, periodDays: 21 },
  ]) assert.throws(() => validateHypothesis(hypothesis), RangeError);
  assert.deepEqual(validateHypothesis({ kind: 'insufficient' }), { kind: 'insufficient' });
});

test('blind presentation path omits ideal curve and geometry', () => {
  const series = createMysterySeries();
  assert.deepEqual(createMysterySeries().observations, series.observations);
  const blind = presentationSeries(series, false);
  assert.deepEqual(Object.keys(blind), ['observations']);
  assert.deepEqual(Object.keys(blind.observations[0]), ['timeDays', 'flux']);
  assert.equal(blind.observations.length, 2881);
  assert.ok(blind.observations.some(({ flux }) => flux > 1));
  assert.equal(presentationSeries(series, true).groundTruth, series.groundTruth);
  const [low, high] = plotFluxDomain(blind.observations, blind.groundTruth, 0, 20);
  assert.ok(low < 1 && high > 1);
});

test('fixed target has five repeated central transits and known model depth', () => {
  const series = createMysterySeries();
  for (let cycle = 0; cycle < 5; cycle += 1) {
    const timeDays = MYSTERY_CONFIG.transitEpochDays + cycle * MYSTERY_CONFIG.periodDays;
    const index = Math.round(timeDays * 144);
    assert.ok(Math.abs(series.observations[index].timeDays - timeDays) < 1e-12);
    assert.ok(Math.abs(series.groundTruth[index].idealFlux - 0.994375) < 1e-12);
  }
});

test('reveal comparison uses percentage points, days, and dimensionless ratio', () => {
  const hypothesis = validateHypothesis({ kind: 'estimate', depthPercent: 0.5, periodDays: 4.6 });
  const comparison = compareHypothesis(hypothesis);
  assert.ok(Math.abs(comparison.actual.depthPercent - 0.5625) < 1e-12);
  assert.ok(Math.abs(comparison.error.depthPercentagePoints - 0.0625) < 1e-12);
  assert.ok(Math.abs(comparison.error.periodDays - 0.1) < 1e-12);
  assert.ok(Math.abs(comparison.error.radiusRatio - Math.abs(Math.sqrt(0.005) - 0.075)) < 1e-12);
  assert.deepEqual(compareHypothesis({ kind: 'insufficient' }).error, null);
});
