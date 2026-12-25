/** Nearest measured sample for a continuous observation time in days. */
export function nearestSampleIndex(observations, timeDays) {
  if (!observations.length || !Number.isFinite(timeDays)) {
    throw new RangeError('observations must be nonempty and timeDays finite');
  }
  const first = observations[0].timeDays;
  const last = observations.at(-1).timeDays;
  if (timeDays <= first) return 0;
  if (timeDays >= last) return observations.length - 1;
  let low = 0;
  let high = observations.length - 1;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (observations[middle].timeDays < timeDays) low = middle + 1;
    else high = middle;
  }
  return timeDays - observations[low - 1].timeDays <= observations[low].timeDays - timeDays
    ? low - 1 : low;
}

/** Time domain in days. Focus spans 24 hours except at observation edges. */
export function plotTimeDomain(view, timeDays, startDays, endDays) {
  if (view === 'full') return [startDays, endDays];
  if (view !== 'focus') throw new RangeError('view must be focus or full');
  const width = Math.min(1, endDays - startDays);
  const low = Math.max(startDays, Math.min(timeDays - width / 2, endDays - width));
  return [low, low + width];
}

/** Flux domain includes visible values, plus a readable margin. */
export function plotFluxDomain(observations, groundTruth, startDays, endDays) {
  let minimum = 1;
  let maximum = 1;
  for (let index = 0; index < observations.length; index += 1) {
    const time = observations[index].timeDays;
    if (time < startDays || time > endDays) continue;
    minimum = Math.min(minimum, observations[index].flux);
    maximum = Math.max(maximum, observations[index].flux);
    if (groundTruth) {
      minimum = Math.min(minimum, groundTruth[index].idealFlux);
      maximum = Math.max(maximum, groundTruth[index].idealFlux);
    }
  }
  const span = Math.max(maximum - minimum, 0.0004);
  return [minimum - span * 0.12, maximum + span * 0.12];
}
