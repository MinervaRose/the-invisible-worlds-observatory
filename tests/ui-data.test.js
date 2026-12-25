import test from 'node:test';
import assert from 'node:assert/strict';
import { nearestSampleIndex, plotFluxDomain, plotTimeDomain } from '../src/ui/data.js';
import { DEFAULT_CONFIG, generateTimeSeries } from '../src/science/transit.js';

test('nearest sample uses observation days and clamps endpoints', () => {
  const observations = [0, 10 / 1440, 20 / 1440].map((timeDays) => ({ timeDays, flux: 1 }));
  assert.equal(nearestSampleIndex(observations, -1), 0);
  assert.equal(nearestSampleIndex(observations, 6 / 1440), 1);
  assert.equal(nearestSampleIndex(observations, 20 / 1440), 2);
  assert.equal(nearestSampleIndex(observations, 10), 2);
});

test('focus window is one day and respects full observation bounds', () => {
  assert.deepEqual(plotTimeDomain('focus', 1.25, 0, 20), [0.75, 1.75]);
  assert.deepEqual(plotTimeDomain('focus', 0, 0, 20), [0, 1]);
  assert.deepEqual(plotTimeDomain('focus', 20, 0, 20), [19, 20]);
  assert.deepEqual(plotTimeDomain('full', 1.25, 0, 20), [0, 20]);
});

test('flux axis includes noisy measurements above baseline', () => {
  const series = generateTimeSeries({ ...DEFAULT_CONFIG, noisePpm: 1000, seed: 42 });
  const [low, high] = plotFluxDomain(series.observations, series.groundTruth, 0, 20);
  assert.ok(low < Math.min(...series.observations.map((sample) => sample.flux)));
  assert.ok(high > Math.max(...series.observations.map((sample) => sample.flux)));
  assert.ok(high > 1);
});
