import { addGaussianNoise, validateSeed } from './noise.js';

// SI constants for a solar-like star. Planet mass is neglected.
export const SOLAR_MASS_KG = 1.98847e30;
export const SOLAR_RADIUS_M = 6.957e8;
export const GRAVITATIONAL_CONSTANT_SI = 6.67430e-11;
export const SECONDS_PER_DAY = 86400;
export const MAX_SAMPLES = 1_000_000;

export const DEFAULT_CONFIG = Object.freeze({
  radiusRatio: 0.1,
  periodDays: 4,
  noisePpm: 0,
  seed: 0,
  startDays: 0,
  endDays: 20,
  cadenceMinutes: 10,
  transitEpochDays: 1.25,
});

function finite(name, value) {
  if (!Number.isFinite(value)) throw new RangeError(`${name} must be finite`);
}

function validateRadiusRatio(k) {
  finite('radiusRatio', k);
  if (k !== 0 && (k < 0.03 || k > 0.2)) {
    throw new RangeError('radiusRatio must be 0 or between 0.03 and 0.20');
  }
}

function validatePeriod(periodDays) {
  finite('periodDays', periodDays);
  if (periodDays < 2 || periodDays > 8) {
    throw new RangeError('periodDays must be between 2 and 8 days');
  }
}

/** Kepler's third law, a/R_star; input period is in days. */
export function orbitalRadiusStellarRadii(periodDays) {
  validatePeriod(periodDays);
  const periodSeconds = periodDays * SECONDS_PER_DAY;
  const radiusMeters = Math.cbrt(
    GRAVITATIONAL_CONSTANT_SI * SOLAR_MASS_KG * periodSeconds ** 2 / (4 * Math.PI ** 2),
  );
  return radiusMeters / SOLAR_RADIUS_M;
}

/**
 * Edge-on circular orbit. Signed skyX and separation are in stellar radii.
 * theta=0 is central foreground transit; cos(theta)>0 denotes foreground.
 */
export function orbitGeometry(timeDays, periodDays, transitEpochDays = 1.25) {
  finite('timeDays', timeDays);
  validatePeriod(periodDays);
  finite('transitEpochDays', transitEpochDays);
  const phaseCycles = (timeDays - transitEpochDays) / periodDays;
  // Reduce phase before trig to retain precision for ordinary long timelines.
  const phase = phaseCycles - Math.round(phaseCycles);
  const theta = 2 * Math.PI * phase;
  const skyX = orbitalRadiusStellarRadii(periodDays) * Math.sin(theta);
  return {
    skyX,
    projectedSeparation: Math.abs(skyX),
    foreground: Math.cos(theta) > 0,
  };
}

/** Overlap area of unit stellar disc and opaque planet (stellar-radius squared). */
export function occultedArea(projectedSeparation, radiusRatio) {
  finite('projectedSeparation', projectedSeparation);
  if (projectedSeparation < 0) throw new RangeError('projectedSeparation must be nonnegative');
  validateRadiusRatio(radiusRatio);
  const z = projectedSeparation;
  const k = radiusRatio;
  if (k === 0 || z >= 1 + k) return 0;
  if (z <= 1 - k) return Math.PI * k * k;

  const clamp = (x) => Math.max(-1, Math.min(1, x));
  const starAngle = Math.acos(clamp((z * z + 1 - k * k) / (2 * z)));
  const planetAngle = Math.acos(clamp((z * z + k * k - 1) / (2 * z * k)));
  // Factored radicand avoids subtraction of nearly equal large squares.
  const radicand = (-z + 1 + k) * (z + 1 - k) * (z - 1 + k) * (z + 1 + k);
  const area = starAngle + k * k * planetAngle - 0.5 * Math.sqrt(Math.max(0, radicand));
  // Roundoff near contact may otherwise create a tiny negative or oversized area.
  return Math.max(0, Math.min(Math.PI * k * k, area));
}

/** Ideal unit-baseline flux and its ground-truth geometry at time in days. */
export function idealFluxAt(timeDays, radiusRatio, periodDays, transitEpochDays = 1.25) {
  validateRadiusRatio(radiusRatio);
  const orbit = orbitGeometry(timeDays, periodDays, transitEpochDays);
  const area = orbit.foreground ? occultedArea(orbit.projectedSeparation, radiusRatio) : 0;
  return {
    flux: 1 - area / Math.PI,
    geometry: {
      ...orbit,
      fullOverlap: orbit.foreground && radiusRatio > 0 && orbit.projectedSeparation <= 1 - radiusRatio,
      anyOverlap: orbit.foreground && area > 0,
    },
  };
}

/**
 * Generate a deterministic time series. Observations contain only timeDays and
 * measured flux. Parallel groundTruth entries hold ideal flux and geometry;
 * callers must withhold groundTruth from learners until an explicit reveal.
 * Inclusive endpoint when exactly on cadence; time comes from integer indices.
 */
export function generateTimeSeries(config = DEFAULT_CONFIG) {
  const {
    radiusRatio, periodDays, noisePpm, seed, startDays,
    endDays, cadenceMinutes, transitEpochDays,
  } = config;
  validateRadiusRatio(radiusRatio);
  validatePeriod(periodDays);
  finite('noisePpm', noisePpm);
  if (noisePpm < 0 || noisePpm > 5000) throw new RangeError('noisePpm must be between 0 and 5000');
  validateSeed(seed);
  finite('startDays', startDays);
  finite('endDays', endDays);
  finite('cadenceMinutes', cadenceMinutes);
  finite('transitEpochDays', transitEpochDays);
  if (endDays <= startDays) throw new RangeError('endDays must exceed startDays');
  if (cadenceMinutes <= 0) throw new RangeError('cadenceMinutes must be positive');
  const cadenceDays = cadenceMinutes / 1440;
  const steps = (endDays - startDays) / cadenceDays;
  const roundedSteps = Math.round(steps);
  const onCadence = Math.abs(steps - roundedSteps) <= 1e-10;
  const sampleCount = (onCadence ? roundedSteps : Math.floor(steps)) + 1;
  if (!Number.isSafeInteger(sampleCount) || sampleCount > MAX_SAMPLES) {
    throw new RangeError(`sample count must be at most ${MAX_SAMPLES}`);
  }

  const observations = [];
  const groundTruth = [];
  let state = seed;
  for (let index = 0; index < sampleCount; index += 1) {
    const timeDays = onCadence && index === sampleCount - 1
      ? endDays : startDays + index * cadenceDays;
    const ideal = idealFluxAt(timeDays, radiusRatio, periodDays, transitEpochDays);
    const measured = addGaussianNoise(ideal.flux, noisePpm, state);
    observations.push({ timeDays, flux: measured.flux });
    groundTruth.push({ idealFlux: ideal.flux, geometry: ideal.geometry });
    state = measured.state;
  }
  return { observations, groundTruth };
}
