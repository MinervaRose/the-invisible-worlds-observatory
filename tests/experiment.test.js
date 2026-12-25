import test from 'node:test';
import assert from 'node:assert/strict';
import { estimateRadiusRatio, summarizeRuns } from '../scripts/run-experiment.js';

const sample = (flux, fullOverlap, anyOverlap = fullOverlap, foreground = true) => ({
  observation: { flux },
  truth: { geometry: { fullOverlap, anyOverlap, foreground } },
});
function estimate(samples, trueRadiusRatio = 0.1) {
  return estimateRadiusRatio(samples.map((point) => point.observation), samples.map((point) => point.truth), trueRadiusRatio);
}

test('exact noiseless recovery excludes partial overlap and counts both windows', () => {
  const result = estimate([
    sample(1, false, false), sample(0.99, true), sample(0.4, false, true),
    sample(1, false, false, false), sample(0.99, true),
  ]);
  assert.equal(result.totalSamples, 5);
  assert.equal(result.fullCount, 2);
  assert.equal(result.outCount, 2);
  assert.ok(Math.abs(result.estimatedDepthFraction - 0.01) < 1e-14);
  assert.ok(Math.abs(result.estimatedRadiusRatio - 0.1) < 1e-14);
  assert.equal(result.depthClamped, false);
});

test('signed errors can be positive or negative; non-positive depth is retained and clamped', () => {
  const high = estimate([sample(1, false, false), sample(0.96, true)]);
  const low = estimate([sample(1, false, false), sample(0.9975, true)]);
  const clamped = estimate([sample(0.99, false, false), sample(1.01, true)]);
  assert.ok(high.signedError > 0);
  assert.ok(low.signedError < 0);
  assert.ok(clamped.estimatedDepthFraction < 0);
  assert.equal(clamped.estimatedRadiusRatio, 0);
  assert.equal(clamped.signedError, -0.1);
  assert.equal(clamped.depthClamped, true);
});

test('invalid or empty measurement windows fail explicitly', () => {
  assert.throws(() => estimate([]), RangeError);
  assert.throws(() => estimate([sample(1, false, false)]), RangeError);
  assert.throws(() => estimate([sample(0.99, true)]), RangeError);
  assert.throws(() => estimate([sample(NaN, true), sample(1, false, false)]), RangeError);
});

test('summary uses mean signed error, RMSE, run counts, and clamps', () => {
  const rows = summarizeRuns([
    { noisePpm: 1000, estimatedRadiusRatio: 0.08, signedError: -0.02, depthClamped: false },
    { noisePpm: 0, estimatedRadiusRatio: 0.1, signedError: 0, depthClamped: false },
    { noisePpm: 1000, estimatedRadiusRatio: 0.12, signedError: 0.02, depthClamped: true },
  ]);
  assert.deepEqual(rows[0], { noisePpm: 0, runs: 1, meanEstimate: 0.1, bias: 0, rmse: 0, clampCount: 0 });
  assert.ok(Math.abs(rows[1].meanEstimate - 0.1) < 1e-14);
  assert.equal(rows[1].bias, 0);
  assert.equal(rows[1].rmse, 0.02);
  assert.equal(rows[1].clampCount, 1);
});
