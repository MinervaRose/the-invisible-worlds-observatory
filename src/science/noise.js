/** Seed/state are unsigned 32-bit integers, including zero (0..2^32-1). */
export function validateSeed(seed) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
    throw new RangeError('seed must be an integer from 0 to 4294967295');
  }
}

/**
 * One step of the Numerical Recipes 32-bit linear congruential generator.
 * Arithmetic wraps modulo 2^32. The half-unit offset keeps u strictly in
 * (0, 1), including for seed 0, so Box-Muller never evaluates log(0).
 * Returns a new state: the caller owns the stream and no global state exists.
 */
export function nextUniform(state) {
  validateSeed(state);
  const nextState = (Math.imul(1664525, state) + 1013904223) >>> 0;
  return { value: (nextState + 0.5) / 0x100000000, state: nextState };
}

/** Standard normal draw using two uniforms and the Box-Muller transform. */
export function nextGaussian(state) {
  const first = nextUniform(state);
  const second = nextUniform(first.state);
  return {
    value: Math.sqrt(-2 * Math.log(first.value)) * Math.cos(2 * Math.PI * second.value),
    state: second.state,
  };
}

/** Add independent Gaussian measurement noise; ppm means parts per million. */
export function addGaussianNoise(idealFlux, noisePpm, state) {
  if (!Number.isFinite(idealFlux)) throw new RangeError('idealFlux must be finite');
  if (!Number.isFinite(noisePpm) || noisePpm < 0 || noisePpm > 5000) {
    throw new RangeError('noisePpm must be finite and between 0 and 5000');
  }
  validateSeed(state);
  if (noisePpm === 0) return { flux: idealFlux, state };
  const draw = nextGaussian(state);
  return { flux: idealFlux + draw.value * noisePpm / 1_000_000, state: draw.state };
}
