import { plotFluxDomain, plotTimeDomain } from './data.js';

const colors = {
  grid: '#82728f48',
  text: '#b8a9c5',
  measured: '#e4a9ca',
  ideal: '#e6c77d',
  cursor: '#f1e7f6',
};

function prepareCanvas(canvas) {
  const width = Math.max(1, canvas.clientWidth);
  const height = Math.max(1, canvas.clientHeight);
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  return { ctx, width, height };
}

function drawStarfield(ctx, width, height) {
  for (let index = 0; index < 85; index += 1) {
    const x = ((index * 127.71 + index * index * 3.17) % 997) / 997 * width;
    const y = ((index * 71.19 + index * index * 11.31) % 991) / 991 * height;
    const radius = index % 12 === 0 ? 1.15 : 0.55;
    ctx.fillStyle = index % 5 === 0 ? '#d4bbd78e' : '#f3edf73b';
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    ctx.fill();
  }
}

/** Scene geometry comes directly from idealFluxAt at the displayed time. */
export function renderScene(canvas, geometry, radiusRatio) {
  const { ctx, width, height } = prepareCanvas(canvas);
  const centerX = width * 0.5;
  const centerY = height * 0.49;
  const starRadius = Math.min(width * 0.275, height * 0.34, 158);
  const planetRadius = radiusRatio * starRadius;
  drawStarfield(ctx, width, height);

  ctx.strokeStyle = '#d8bce52b';
  ctx.setLineDash([2, 7]);
  ctx.beginPath();
  ctx.moveTo(0, centerY);
  ctx.lineTo(width, centerY);
  ctx.stroke();
  ctx.setLineDash([]);

  const atmosphere = ctx.createRadialGradient(centerX, centerY, starRadius * 0.58, centerX, centerY, starRadius * 1.7);
  atmosphere.addColorStop(0, '#d6a75735');
  atmosphere.addColorStop(0.55, '#d6a7571c');
  atmosphere.addColorStop(1, '#d6a75700');
  ctx.fillStyle = atmosphere;
  ctx.beginPath();
  ctx.arc(centerX, centerY, starRadius * 1.7, 0, 2 * Math.PI);
  ctx.fill();

  ctx.save();
  ctx.shadowColor = '#f1c979';
  ctx.shadowBlur = 34;
  const star = ctx.createRadialGradient(centerX - starRadius * 0.32, centerY - starRadius * 0.3, starRadius * 0.06, centerX, centerY, starRadius);
  star.addColorStop(0, '#fff3ca');
  star.addColorStop(0.48, '#f4d293');
  star.addColorStop(0.86, '#dba965');
  star.addColorStop(1, '#a76845');
  ctx.fillStyle = star;
  ctx.beginPath();
  ctx.arc(centerX, centerY, starRadius, 0, 2 * Math.PI);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.arc(centerX, centerY, starRadius - 1, 0, 2 * Math.PI);
  ctx.clip();
  for (let i = 0; i < 5; i += 1) {
    const y = centerY - starRadius * 0.55 + i * starRadius * 0.27;
    ctx.strokeStyle = i % 2 ? '#fff1c309' : '#9a624209';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(centerX + (i % 3 - 1) * starRadius * 0.12, y, starRadius * 0.74, starRadius * 0.12, -0.07, 0.12, Math.PI - 0.12);
    ctx.stroke();
  }
  ctx.restore();

  // The planet is invisible behind the star; the real orbital radius may place
  // it outside this deliberately cropped sky-plane viewport.
  const planetX = centerX + geometry.skyX * starRadius;
  if (geometry.foreground && radiusRatio > 0 && planetX + planetRadius >= 0 && planetX - planetRadius <= width) {
    ctx.save();
    ctx.shadowColor = '#080917';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#100f20';
    ctx.strokeStyle = '#b8a4c9';
    ctx.lineWidth = Math.max(1, starRadius * 0.011);
    ctx.beginPath();
    ctx.arc(planetX, centerY, planetRadius, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

/** An observation-only illustration: no orbit or planet information is drawn. */
export function renderBlindTarget(canvas) {
  const { ctx, width, height } = prepareCanvas(canvas);
  const centerX = width * 0.5;
  const centerY = height * 0.49;
  const radius = Math.min(width * 0.18, height * 0.24, 95);
  drawStarfield(ctx, width, height);
  const glow = ctx.createRadialGradient(centerX, centerY, radius * 0.3, centerX, centerY, radius * 2.8);
  glow.addColorStop(0, '#f4d29366');
  glow.addColorStop(0.5, '#d6b56e28');
  glow.addColorStop(1, '#d6b56e00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(centerX, centerY, radius * 2.8, 0, 2 * Math.PI);
  ctx.fill();
  const star = ctx.createRadialGradient(centerX - radius * 0.3, centerY - radius * 0.3, radius * 0.05, centerX, centerY, radius);
  star.addColorStop(0, '#fff3d4');
  star.addColorStop(0.7, '#eac987');
  star.addColorStop(1, '#ad784d');
  ctx.fillStyle = star;
  ctx.beginPath();
  ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
  ctx.fill();
  ctx.strokeStyle = '#d6b56e4d';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(centerX, centerY, radius * 1.45, 0, 2 * Math.PI);
  ctx.stroke();
}

/** Draw observations; add the model only when supplied by the caller. */
export function renderPlot(canvas, series, view, timeDays, currentIdealFlux = null) {
  const { ctx, width, height } = prepareCanvas(canvas);
  const observations = series.observations;
  const groundTruth = series.groundTruth;
  const [timeMin, timeMax] = plotTimeDomain(view, timeDays, observations[0].timeDays, observations.at(-1).timeDays);
  const [fluxMin, fluxMax] = plotFluxDomain(observations, groundTruth, timeMin, timeMax);
  const left = width < 440 ? 53 : 64;
  const right = 18;
  const top = 42;
  const bottom = 34;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const x = (time) => left + (time - timeMin) / (timeMax - timeMin) * plotWidth;
  const y = (flux) => top + (fluxMax - flux) / (fluxMax - fluxMin) * plotHeight;

  ctx.font = '10px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = colors.text;
  ctx.strokeStyle = colors.grid;
  ctx.lineWidth = 1;
  for (let index = 0; index <= 4; index += 1) {
    const fraction = index / 4;
    const gy = top + fraction * plotHeight;
    ctx.beginPath();
    ctx.moveTo(left, gy);
    ctx.lineTo(width - right, gy);
    ctx.stroke();
    ctx.textAlign = 'right';
    ctx.fillText((fluxMax - fraction * (fluxMax - fluxMin)).toFixed(4), left - 8, gy + 3);
    const gx = left + fraction * plotWidth;
    ctx.beginPath();
    ctx.moveTo(gx, top);
    ctx.lineTo(gx, height - bottom);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillText((timeMin + fraction * (timeMax - timeMin)).toFixed(view === 'full' ? 0 : 2), gx, height - 12);
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(left, top, plotWidth, plotHeight);
  ctx.clip();
  if (groundTruth) {
    ctx.strokeStyle = colors.ideal;
    ctx.lineWidth = 2;
    ctx.beginPath();
    let started = false;
    for (let i = 0; i < observations.length; i += 1) {
      const time = observations[i].timeDays;
      if (time < timeMin || time > timeMax) continue;
      if (!started) { ctx.moveTo(x(time), y(groundTruth[i].idealFlux)); started = true; }
      else ctx.lineTo(x(time), y(groundTruth[i].idealFlux));
    }
    ctx.stroke();
  }

  ctx.fillStyle = colors.measured;
  ctx.globalAlpha = view === 'full' ? 0.64 : 0.82;
  const dot = view === 'full' ? 1.35 : 2.2;
  for (let i = 0; i < observations.length; i += 1) {
    const sample = observations[i];
    if (sample.timeDays < timeMin || sample.timeDays > timeMax) continue;
    ctx.beginPath();
    ctx.arc(x(sample.timeDays), y(sample.flux), dot, 0, 2 * Math.PI);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.strokeStyle = colors.cursor;
  ctx.lineWidth = 1;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(x(timeDays), top);
  ctx.lineTo(x(timeDays), height - bottom);
  ctx.stroke();
  ctx.setLineDash([]);
  if (groundTruth && currentIdealFlux !== null) {
    ctx.fillStyle = colors.ideal;
    ctx.beginPath();
    ctx.arc(x(timeDays), y(currentIdealFlux), 4, 0, 2 * Math.PI);
    ctx.fill();
  }
  ctx.restore();
}
