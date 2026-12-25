import { DEFAULT_CONFIG, generateTimeSeries } from '../science/transit.js';

// Fixed educational target MR-003. Seed 42 is documented for reproducibility.
// This is pedagogical concealment in the UI, not a security boundary.
export const MYSTERY_CONFIG = Object.freeze({
  ...DEFAULT_CONFIG,
  radiusRatio: 0.075,
  periodDays: 4.5,
  transitEpochDays: 1.25,
  noisePpm: 1000,
  seed: 42,
});

export function createMysterySeries() {
  return generateTimeSeries(MYSTERY_CONFIG);
}

/** Closest foreground transit center inside the observed time window. Reveal only. */
export function nearestObservedTransitCenter(timeDays, config = MYSTERY_CONFIG) {
  const { transitEpochDays, periodDays, startDays, endDays } = config;
  if (![timeDays, transitEpochDays, periodDays, startDays, endDays].every(Number.isFinite)
    || periodDays <= 0 || endDays < startDays) throw new RangeError('Invalid transit window');
  const first = Math.ceil((startDays - transitEpochDays) / periodDays);
  const last = Math.floor((endDays - transitEpochDays) / periodDays);
  if (first > last) throw new RangeError('No transit center in observation window');
  const cycle = Math.max(first, Math.min(last, Math.round((timeDays - transitEpochDays) / periodDays)));
  return transitEpochDays + cycle * periodDays;
}

/** The blind renderer receives no model values or ground-truth geometry. */
export function presentationSeries(series, showModel) {
  return showModel
    ? { observations: series.observations, groundTruth: series.groundTruth }
    : { observations: series.observations };
}

/** Inputs are percentages, not flux fractions. 0.5625% implies k=0.075. */
export function radiusRatioFromDepthPercent(depthPercent) {
  if (!Number.isFinite(depthPercent) || depthPercent <= 0 || depthPercent > 10) {
    throw new RangeError('Depth must be greater than 0% and at most 10%.');
  }
  return Math.sqrt(depthPercent / 100);
}

/** Numeric hypotheses allow 0<depth<=10% and 0<period<=20 days. */
export function validateHypothesis({ kind, depthPercent, periodDays }) {
  if (kind === 'insufficient') return { kind };
  if (kind !== 'estimate') throw new RangeError('Select an estimate or insufficient evidence.');
  if (!Number.isFinite(periodDays) || periodDays <= 0 || periodDays > 20) {
    throw new RangeError('Period must be greater than 0 and at most 20 days.');
  }
  const radiusRatio = radiusRatioFromDepthPercent(depthPercent);
  return { kind, depthPercent, periodDays, radiusRatio };
}

/** Reveal-only values and absolute differences; depth error is in percentage points. */
export function compareHypothesis(hypothesis, truth = MYSTERY_CONFIG) {
  const actual = {
    periodDays: truth.periodDays,
    depthPercent: truth.radiusRatio ** 2 * 100,
    radiusRatio: truth.radiusRatio,
  };
  if (hypothesis.kind === 'insufficient') return { actual, estimate: null, error: null };
  return {
    actual,
    estimate: hypothesis,
    error: {
      periodDays: Math.abs(hypothesis.periodDays - actual.periodDays),
      depthPercentagePoints: Math.abs(hypothesis.depthPercent - actual.depthPercent),
      radiusRatio: Math.abs(hypothesis.radiusRatio - actual.radiusRatio),
    },
  };
}
