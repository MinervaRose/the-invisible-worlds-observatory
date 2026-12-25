import test from 'node:test';
import assert from 'node:assert/strict';
import { addGaussianNoise, nextGaussian, nextUniform } from '../src/science/noise.js';
import { DEFAULT_CONFIG, generateTimeSeries } from '../src/science/transit.js';

test('uniform and Gaussian state transitions are deterministic and finite', () => {
  const first = nextUniform(0);
  assert.equal(first.state, 1013904223);
  assert.ok(first.value > 0 && first.value < 1);
  assert.deepEqual(nextUniform(0), first);
  const gaussian = nextGaussian(0);
  assert.ok(Number.isFinite(gaussian.value));
  assert.equal(gaussian.state, nextUniform(first.state).state);
});

test('ppm noise scaling is linear for a fixed seed', () => {
  const low = addGaussianNoise(1, 1000, 42);
  const high = addGaussianNoise(1, 2000, 42);
  assert.ok(Math.abs((high.flux - 1) - 2 * (low.flux - 1)) < 1e-15);
  assert.equal(low.state, high.state);
  assert.deepEqual(addGaussianNoise(0.99, 0, 42), { flux: 0.99, state: 42 });
});

test('same seed reproduces observations; another seed changes only noise', () => {
  const config = { ...DEFAULT_CONFIG, noisePpm: 1000, seed: 42 };
  const a = generateTimeSeries(config);
  const b = generateTimeSeries(config);
  const c = generateTimeSeries({ ...config, seed: 43 });
  assert.deepEqual(a, b);
  assert.deepEqual(a.groundTruth, c.groundTruth);
  assert.notDeepEqual(a.observations, c.observations);
  assert.ok(a.observations.some(({ flux }) => flux > 1));
  assert.ok(a.observations.some(({ flux }) => flux < 1));
});
