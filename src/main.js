import './style.css';
import { DEFAULT_CONFIG, generateTimeSeries, idealFluxAt } from './science/transit.js';
import { validateSeed } from './science/noise.js';
import { nearestSampleIndex } from './ui/data.js';
import { MYSTERY_CONFIG, compareHypothesis, createMysterySeries, nearestObservedTransitCenter, presentationSeries, radiusRatioFromDepthPercent, validateHypothesis } from './ui/investigation.js';
import { renderBlindTarget, renderPlot, renderScene } from './ui/render.js';

const $ = (id) => document.getElementById(id);
const controls = { radius: $('radius-input'), period: $('period-input'), noise: $('noise-input'), seed: $('seed-input'), time: $('time-input'), play: $('play-button'), reset: $('reset-button') };
const sceneCanvas = $('scene-canvas');
const plotCanvas = $('plot-canvas');
const initialConfig = Object.freeze({ ...DEFAULT_CONFIG, noisePpm: 1000, seed: 42 });
const initialTimeDays = 1.20;
const initialMysteryTimeDays = 10; // Neutral midpoint, not a transit marker.
const playbackDaysPerSecond = 0.016;

const explore = { config: { ...initialConfig }, series: generateTimeSeries(initialConfig), timeDays: initialTimeDays, view: 'focus' };
const investigate = { series: createMysterySeries(), timeDays: initialMysteryTimeDays, view: 'full', stage: 'blind', hypothesis: null };
let mode = 'explore';
let playing = false;
let frameId = null;
let previousFrameTime = null;
const activeState = () => mode === 'explore' ? explore : investigate;

function render() {
  const isExplore = mode === 'explore';
  const blind = !isExplore && investigate.stage !== 'revealed';
  const state = activeState();
  const config = isExplore ? explore.config : MYSTERY_CONFIG;
  const current = blind ? null : idealFluxAt(state.timeDays, config.radiusRatio, config.periodDays, config.transitEpochDays);
  const sampleIndex = nearestSampleIndex(state.series.observations, state.timeDays);
  const sample = state.series.observations[sampleIndex];

  $('explore-heading').hidden = !isExplore;
  $('explore-control-grid').hidden = !isExplore;
  $('explore-seed').hidden = !isExplore;
  $('investigation-panel').hidden = isExplore;
  $('scene-readouts').hidden = blind;
  $('blind-scene-readout').hidden = !blind;
  $('ideal-legend').hidden = blind;
  $('hypothesis-form').hidden = isExplore || investigate.stage !== 'blind';
  $('committed-state').hidden = isExplore || investigate.stage !== 'committed';
  $('revealed-state').hidden = isExplore || investigate.stage !== 'revealed';
  $('intro-copy').textContent = isExplore
    ? 'An unseen world leaves a signature in starlight. Change its properties and watch the evidence emerge.'
    : 'A recurring anomaly appears in synthetic brightness measurements of target MR-003. Examine the evidence and consider what may explain it.';
  $('mission-mode').textContent = isExplore ? 'MISSION 03 / EXPLORATION' : 'MISSION 03 / INVESTIGATION';
  $('investigation-title').textContent = investigate.stage === 'revealed' ? 'The simulated system' : 'Your hypothesis';
  $('deck-label').textContent = isExplore ? 'OBSERVATION DECK / KNOWN SYSTEM' : 'OBSERVATION DECK / TARGET MR-003';
  $('scene-kicker').textContent = blind ? '01 / THE TARGET' : '01 / THE SYSTEM';
  $('scene-title').textContent = blind ? 'An unknown source' : (isExplore ? 'A world in silhouette' : 'Simulated MR-003 system');
  $('scene-tag').textContent = blind ? 'ILLUSTRATION ONLY' : 'SCHEMATIC VIEW';
  $('plot-title').textContent = blind ? 'Measured starlight' : 'Light curve';
  $('plot-note').textContent = blind
    ? 'Flux 1.0000 is the unobscured normalized baseline. Individual synthetic measurements may lie above or below it.'
    : 'Flux 1.0000 is the unobscured baseline. Measurements include seeded Gaussian noise and may rise above it.';
  $('assumptions').textContent = blind
    ? 'Synthetic educational observations · Target MR-003 is fictional · A recurring dip alone does not establish a planet'
    : 'Synthetic educational model · One opaque planet · Circular edge-on orbit · Uniformly bright solar-like star · No limb darkening or stellar variability';
  $('jump-work').textContent = isExplore ? 'Jump to controls ↓' : 'Jump to hypothesis ↓';
  for (const button of document.querySelectorAll('.mode-button')) {
    const selected = button.dataset.mode === mode;
    button.classList.toggle('active', selected);
    button.setAttribute('aria-pressed', String(selected));
  }
  for (const button of document.querySelectorAll('.view-button')) {
    const selected = button.dataset.view === state.view;
    button.classList.toggle('active', selected);
    button.setAttribute('aria-pressed', String(selected));
  }

  $('time-value').textContent = `Day ${state.timeDays.toFixed(3)}`;
  $('timeline-time').textContent = `Day ${state.timeDays.toFixed(2)} / ${config.endDays.toFixed(2)}`;
  $('sample-time').textContent = `· day ${sample.timeDays.toFixed(3)}`;
  $('measured-value').textContent = sample.flux.toFixed(5);
  controls.time.value = String(sampleIndex);
  if (isExplore) {
    $('radius-output').textContent = config.radiusRatio.toFixed(3);
    $('period-output').textContent = `${config.periodDays.toFixed(1)} d`;
    $('noise-output').textContent = `${config.noisePpm.toLocaleString('en-US')} ppm`;
    $('depth-value').textContent = `${(config.radiusRatio ** 2 * 100).toFixed(2)}%`;
    $('depth-ppm').textContent = `(${Math.round(config.radiusRatio ** 2 * 1_000_000).toLocaleString('en-US')} ppm)`;
  }

  if (current) {
    const position = current.geometry.foreground
      ? (current.geometry.anyOverlap ? 'Foreground · transit' : 'Foreground · clear') : 'Behind the star';
    $('position-value').textContent = position;
    $('ideal-now').textContent = current.flux.toFixed(5);
    $('scene-description').textContent = `At day ${state.timeDays.toFixed(3)}, the planet is ${position.toLowerCase()}. Projected separation is ${current.geometry.projectedSeparation.toFixed(2)} stellar radii. Illustrative glow and texture; disc sizes and projected separation follow the model. The star is uniformly bright in the calculation.`;
    renderScene(sceneCanvas, current.geometry, config.radiusRatio);
  } else {
    $('scene-description').textContent = 'Illustration of the fictional luminous target MR-003, not a photograph or a reconstruction of its hidden system. No planet or orbital geometry is shown.';
    renderBlindTarget(sceneCanvas);
  }
  const displayedSeries = isExplore ? presentationSeries(explore.series, true) : presentationSeries(investigate.series, !blind);
  plotCanvas.setAttribute('aria-label', `${state.view === 'focus' ? '24-hour focus' : '20-day full'} light curve: normalized measured flux${blind ? '' : ' and ideal model'} versus observation time in days. Selected time day ${state.timeDays.toFixed(3)}, nearest measured sample ${sample.flux.toFixed(5)} at day ${sample.timeDays.toFixed(3)}.`);
  renderPlot(plotCanvas, displayedSeries, state.view, state.timeDays, current?.flux ?? null);
}

function pause() {
  playing = false;
  previousFrameTime = null;
  if (frameId !== null) cancelAnimationFrame(frameId);
  frameId = null;
  controls.play.setAttribute('aria-label', 'Play observation');
  $('play-icon').textContent = '▶';
}
function tick(timestamp) {
  if (!playing) return;
  const state = activeState();
  if (previousFrameTime !== null) {
    state.timeDays = Math.min(20, state.timeDays + Math.min((timestamp - previousFrameTime) / 1000, 0.1) * playbackDaysPerSecond);
    render();
    if (state.timeDays >= 20) { pause(); return; }
  }
  previousFrameTime = timestamp;
  frameId = requestAnimationFrame(tick);
}
controls.play.addEventListener('click', () => {
  if (playing) { pause(); return; }
  const state = activeState();
  if (state.timeDays >= 20) state.timeDays = 0;
  playing = true;
  previousFrameTime = null;
  controls.play.setAttribute('aria-label', 'Pause observation');
  $('play-icon').textContent = '❚❚';
  frameId = requestAnimationFrame(tick);
});
controls.time.addEventListener('input', () => {
  pause();
  const state = activeState();
  state.timeDays = state.series.observations[Number(controls.time.value)].timeDays;
  render();
});
for (const [element, key] of [[controls.radius, 'radiusRatio'], [controls.period, 'periodDays'], [controls.noise, 'noisePpm']]) {
  element.addEventListener('input', () => {
    explore.config = { ...explore.config, [key]: Number(element.value) };
    explore.series = generateTimeSeries(explore.config);
    render();
  });
}
controls.seed.addEventListener('input', () => {
  const value = Number(controls.seed.value);
  const error = $('seed-error');
  try {
    if (controls.seed.value.trim() === '') throw new RangeError('Enter a seed.');
    validateSeed(value);
    error.hidden = true;
    error.textContent = '';
    controls.seed.removeAttribute('aria-invalid');
    explore.config = { ...explore.config, seed: value };
    explore.series = generateTimeSeries(explore.config);
    render();
  } catch {
    error.textContent = 'Enter a whole number from 0 to 4,294,967,295.';
    error.hidden = false;
    controls.seed.setAttribute('aria-invalid', 'true');
  }
});
for (const button of document.querySelectorAll('.view-button')) button.addEventListener('click', () => { activeState().view = button.dataset.view; render(); });
for (const button of document.querySelectorAll('.mode-button')) button.addEventListener('click', () => {
  if (mode === button.dataset.mode) return;
  pause();
  mode = button.dataset.mode;
  render();
});
controls.reset.addEventListener('click', () => {
  pause();
  explore.config = { ...initialConfig };
  explore.series = generateTimeSeries(explore.config);
  explore.timeDays = initialTimeDays;
  explore.view = 'focus';
  controls.radius.value = String(explore.config.radiusRatio);
  controls.period.value = String(explore.config.periodDays);
  controls.noise.value = String(explore.config.noisePpm);
  controls.seed.value = String(explore.config.seed);
  $('seed-error').hidden = true;
  $('seed-error').textContent = '';
  controls.seed.removeAttribute('aria-invalid');
  render();
});

const selectedEvidenceKind = () => document.querySelector('input[name="evidence"]:checked').value;
function updateInference() {
  const insufficient = selectedEvidenceKind() === 'insufficient';
  $('estimate-fields').hidden = insufficient;
  $('depth-input').disabled = insufficient;
  $('candidate-period-input').disabled = insufficient;
  $('hypothesis-error').hidden = true;
  if (insufficient) { $('inferred-radius-value').textContent = '—'; return; }
  try {
    const raw = $('depth-input').value.trim();
    if (raw === '') throw new RangeError('Missing depth');
    $('inferred-radius-value').textContent = radiusRatioFromDepthPercent(Number(raw)).toFixed(4);
  } catch { $('inferred-radius-value').textContent = '—'; }
}
for (const radio of document.querySelectorAll('input[name="evidence"]')) radio.addEventListener('change', updateInference);
$('depth-input').addEventListener('input', updateInference);
$('candidate-period-input').addEventListener('input', () => { $('hypothesis-error').hidden = true; });
$('hypothesis-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const error = $('hypothesis-error');
  try {
    const kind = selectedEvidenceKind();
    if (kind === 'estimate' && ($('depth-input').value.trim() === '' || $('candidate-period-input').value.trim() === '')) {
      throw new RangeError('Enter both a depth and a period, or choose insufficient evidence.');
    }
    investigate.hypothesis = validateHypothesis({ kind, depthPercent: Number($('depth-input').value), periodDays: Number($('candidate-period-input').value) });
    investigate.stage = 'committed';
    $('commit-summary').textContent = kind === 'insufficient'
      ? 'You recorded that the evidence is insufficient to estimate a depth and period.'
      : `You recorded ${investigate.hypothesis.depthPercent.toFixed(4)}% depth, ${investigate.hypothesis.periodDays.toFixed(2)} days, and inferred radius ratio ${investigate.hypothesis.radiusRatio.toFixed(4)}.`;
    error.hidden = true;
    render();
  } catch (issue) { error.textContent = issue.message; error.hidden = false; }
});
$('revise-button').addEventListener('click', () => {
  investigate.stage = 'blind';
  investigate.hypothesis = null;
  render();
  $('depth-input').focus();
});
function fillComparison() {
  const comparison = compareHypothesis(investigate.hypothesis);
  const rows = [
    ['Candidate period (days)', comparison.estimate?.periodDays.toFixed(2) ?? 'Not estimated', comparison.actual.periodDays.toFixed(2), comparison.error ? `${comparison.error.periodDays.toFixed(2)} days` : '—'],
    ['Transit depth (%)', comparison.estimate?.depthPercent.toFixed(4) ?? 'Not estimated', comparison.actual.depthPercent.toFixed(4), comparison.error ? `${comparison.error.depthPercentagePoints.toFixed(4)} percentage points` : '—'],
    ['Radius ratio', comparison.estimate?.radiusRatio.toFixed(4) ?? 'Not estimated', comparison.actual.radiusRatio.toFixed(4), comparison.error ? comparison.error.radiusRatio.toFixed(4) : '—'],
  ];
  const body = $('comparison-body');
  body.replaceChildren();
  for (const values of rows) {
    const row = document.createElement('tr');
    for (let index = 0; index < values.length; index += 1) {
      const cell = document.createElement(index === 0 ? 'th' : 'td');
      if (index === 0) cell.scope = 'row';
      else cell.dataset.label = ['Your estimate', 'Synthetic truth', 'Absolute error'][index - 1];
      cell.textContent = values[index];
      row.append(cell);
    }
    body.append(row);
  }
  $('reveal-summary').textContent = investigate.hypothesis.kind === 'insufficient'
    ? 'You chose not to estimate from the available evidence. The known synthetic generator is shown below without an error score.'
    : 'Compare your recorded estimate with the known generator of the synthetic measurements.';
  $('reveal-summary').textContent += ' The generator uses central transit epoch day 1.25, Gaussian noise of 1,000 ppm, and seed 42.';
  $('reveal-summary').textContent += ' The view has moved to the nearest central transit; you can scrub or return to the full series.';
}
$('reveal-button').addEventListener('click', () => {
  if (investigate.stage !== 'committed' || !investigate.hypothesis) return;
  pause();
  investigate.timeDays = nearestObservedTransitCenter(investigate.timeDays);
  investigate.view = 'focus';
  fillComparison();
  investigate.stage = 'revealed';
  render();
});
$('restart-button').addEventListener('click', () => {
  pause();
  investigate.stage = 'blind';
  investigate.hypothesis = null;
  investigate.timeDays = initialMysteryTimeDays;
  investigate.view = 'full';
  $('depth-input').value = '';
  $('candidate-period-input').value = '';
  document.querySelector('input[name="evidence"][value="estimate"]').checked = true;
  $('comparison-body').replaceChildren();
  $('reveal-summary').textContent = '';
  $('commit-summary').textContent = '';
  updateInference();
  render();
});
window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', (event) => { if (event.matches) pause(); });
new ResizeObserver(() => render()).observe(sceneCanvas.parentElement);
new ResizeObserver(() => render()).observe(plotCanvas.parentElement);
updateInference();
render();
