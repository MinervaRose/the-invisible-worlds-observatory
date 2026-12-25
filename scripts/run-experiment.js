import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { DEFAULT_CONFIG, generateTimeSeries } from '../src/science/transit.js';

export const EXPERIMENT_CONFIG = Object.freeze({
  ...DEFAULT_CONFIG,
  radiusRatio: 0.075,
  periodDays: 4.5,
  transitEpochDays: 1.25,
  startDays: 0,
  endDays: 20,
  cadenceMinutes: 10,
});

/** Use noiseless geometry to exclude partial overlap; flux comes from observations. */
export function estimateRadiusRatio(observations, groundTruth, trueRadiusRatio) {
  if (!Array.isArray(observations) || !Array.isArray(groundTruth)
    || observations.length !== groundTruth.length || observations.length === 0
    || !Number.isFinite(trueRadiusRatio) || trueRadiusRatio < 0) {
    throw new RangeError('Invalid series or true radius ratio');
  }
  let fullCount = 0;
  let outCount = 0;
  let fullSum = 0;
  let outSum = 0;
  for (let index = 0; index < observations.length; index += 1) {
    const flux = observations[index]?.flux;
    const geometry = groundTruth[index]?.geometry;
    if (!Number.isFinite(flux) || !geometry || typeof geometry.fullOverlap !== 'boolean'
      || typeof geometry.anyOverlap !== 'boolean' || typeof geometry.foreground !== 'boolean') {
      throw new RangeError(`Invalid sample at index ${index}`);
    }
    if (geometry.fullOverlap) { fullSum += flux; fullCount += 1; }
    else if (!geometry.foreground || !geometry.anyOverlap) { outSum += flux; outCount += 1; }
  }
  if (fullCount === 0 || outCount === 0) throw new RangeError('Full-transit and out-of-transit windows must be nonempty');
  const meanFullFlux = fullSum / fullCount;
  const meanOutFlux = outSum / outCount;
  const estimatedDepthFraction = meanOutFlux - meanFullFlux;
  const depthClamped = estimatedDepthFraction <= 0;
  const estimatedRadiusRatio = Math.sqrt(Math.max(0, estimatedDepthFraction));
  return {
    totalSamples: observations.length, fullCount, outCount,
    meanFullFlux, meanOutFlux,
    trueDepthFraction: trueRadiusRatio ** 2,
    estimatedDepthFraction, depthClamped,
    trueRadiusRatio, estimatedRadiusRatio,
    signedError: estimatedRadiusRatio - trueRadiusRatio,
  };
}

export function summarizeRuns(runs) {
  if (!Array.isArray(runs) || runs.length === 0 || runs.some((run) =>
    !Number.isFinite(run.estimatedRadiusRatio) || !Number.isFinite(run.signedError)
    || !Number.isFinite(run.noisePpm) || typeof run.depthClamped !== 'boolean')) {
    throw new RangeError('Runs must be nonempty and finite');
  }
  const levels = [...new Set(runs.map((run) => run.noisePpm))].sort((a, b) => a - b);
  return levels.map((noisePpm) => {
    const group = runs.filter((run) => run.noisePpm === noisePpm);
    return {
      noisePpm,
      runs: group.length,
      meanEstimate: group.reduce((sum, run) => sum + run.estimatedRadiusRatio, 0) / group.length,
      bias: group.reduce((sum, run) => sum + run.signedError, 0) / group.length,
      rmse: Math.sqrt(group.reduce((sum, run) => sum + run.signedError ** 2, 0) / group.length),
      clampCount: group.filter((run) => run.depthClamped).length,
    };
  });
}

const runColumns = [
  'radius_ratio_true', 'period_days', 'transit_epoch_days', 'start_days', 'end_days',
  'cadence_minutes', 'noise_ppm', 'seed', 'total_samples', 'full_count', 'out_count',
  'mean_full_flux', 'mean_out_flux', 'true_depth_fraction', 'estimated_depth_fraction',
  'depth_clamped', 'estimated_radius_ratio', 'signed_error',
];
const summaryColumns = ['noise_ppm', 'runs', 'mean_estimate', 'bias', 'rmse', 'clamp_count'];
const numberText = (value) => typeof value === 'number' && !Number.isInteger(value)
  ? value.toPrecision(17) : String(value);
function csv(columns, rows) {
  return `${columns.join(',')}\n${rows.map((row) => columns.map((column) => numberText(row[column])).join(',')).join('\n')}\n`;
}

export function runExperiment() {
  const runs = [];
  for (const noisePpm of [0, 1000, 5000]) {
    for (let seed = 1; seed <= 10; seed += 1) {
      const config = { ...EXPERIMENT_CONFIG, noisePpm, seed };
      const series = generateTimeSeries(config);
      const estimate = estimateRadiusRatio(series.observations, series.groundTruth, config.radiusRatio);
      runs.push({
        radius_ratio_true: config.radiusRatio, period_days: config.periodDays,
        transit_epoch_days: config.transitEpochDays, start_days: config.startDays,
        end_days: config.endDays, cadence_minutes: config.cadenceMinutes,
        noise_ppm: noisePpm, seed, total_samples: estimate.totalSamples,
        full_count: estimate.fullCount, out_count: estimate.outCount,
        mean_full_flux: estimate.meanFullFlux, mean_out_flux: estimate.meanOutFlux,
        true_depth_fraction: estimate.trueDepthFraction,
        estimated_depth_fraction: estimate.estimatedDepthFraction,
        depth_clamped: estimate.depthClamped,
        estimated_radius_ratio: estimate.estimatedRadiusRatio,
        signed_error: estimate.signedError,
        ...estimate, noisePpm,
      });
    }
  }
  const summary = summarizeRuns(runs).map((row) => ({
    noise_ppm: row.noisePpm, runs: row.runs, mean_estimate: row.meanEstimate,
    bias: row.bias, rmse: row.rmse, clamp_count: row.clampCount,
  }));
  const directory = resolve(fileURLToPath(new URL('../results/', import.meta.url)));
  mkdirSync(directory, { recursive: true });
  writeFileSync(resolve(directory, 'radius_recovery_runs.csv'), csv(runColumns, runs));
  writeFileSync(resolve(directory, 'radius_recovery_summary.csv'), csv(summaryColumns, summary));
  return { runs, summary };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { runs, summary } = runExperiment();
  console.log(`Wrote ${runs.length} runs and ${summary.length} summary rows to results/`);
  console.table(summary);
}
