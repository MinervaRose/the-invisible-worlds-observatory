# MinervaRose Codex Labs — Mission 03
## How Do You Find an Invisible Planet?
### The Invisible Worlds Observatory — Project & Research Bible

**Status:** Concept approved; implementation not started.  
**Repository:** `the-invisible-worlds-observatory`  
**Audience:** Curious beginners, teenagers and adults; no prior astronomy or coding experience required for using the laboratory.  
**Purpose:** A compact, hands-on DEV Community tutorial demonstrating disciplined human–Codex collaboration. This is not a professional exoplanet detection pipeline.

## 1. Mission briefing

An unidentified stellar system has been assigned to the Invisible Worlds Observatory. Its brightness measurements contain a possible recurring anomaly. Can we infer what is responsible without seeing it directly?

Build one beautiful, browser-based scientific instrument. Explore a known synthetic system, then switch to an unknown target and use its light curve to infer a planetary radius ratio and candidate orbital period.

**Central idea:** A measurement is not a conclusion. We construct models, compare predictions with evidence, and acknowledge what remains unknown.

## 2. Definition of done

The complete mission contains:

- One interactive laboratory with a synchronized transit illustration and light curve.
- Three user-adjustable physical/observational inputs: radius ratio, orbital period and photometric noise.
- A time scrubber or play/pause animation; a reproducible noise seed; reset.
- One mystery target with a hidden synthetic planetary configuration, observational data, learner estimates and a deliberate truth reveal.
- One small reproducible noise-versus-radius-recovery experiment, with a CSV and one suitable visual or summary table.
- Automated simulation tests, documented assumptions, a concise README, and an English DEV tutorial.
- A bespoke AI-generated cover with discreet bottom-right “AI-generated image” disclosure.

Not required: real TESS/Kepler data, ML, automated period searches, 3D, server, accounts, API integration, multiple planets, full game mechanics, or a full research paper. Archive a technical note on Zenodo only if the finished evidence warrants it.

## 3. Experience and visual direction

The interface is an original science-fiction observatory, not a copy of any fictional franchise. The inspirations are scientific ingenuity, hopeful exploration, cosmic scale, and the mystery of unexplained observations.

- Midnight purple `#17132B`, lavender `#A78BDA`, rose `#C889AD`, champagne gold `#D6B56E`, starlight `#F3EDF7`.
- One coherent workstation: observation viewport, light curve, controls, a compact readable briefing and analysis feedback. No unnecessary dashboard panels or decorative status badges.
- A luminous golden star, clearly legible planetary silhouette, subtle starfield and restrained motion. Prioritize readable data, visible units and accessible contrast. Label any schematic scale exaggeration.
- Tone: enthusiastic, precise and curious; not childish, militaristic or pseudo-scientific. No antique academia or florals. No franchise names, logos, character likenesses or copied interface assets.
- Use only local original assets. No runtime network requests or audio dependencies. Respect reduced-motion preference and keyboard interaction.
- In mystery mode, replace the system viewport with an observation-only view until the learner commits estimates and explicitly reveals the ground truth. Never present the simulated appearance as a photographic reconstruction.

**Editorial hook:** Come for the mystery, stay for the science, leave wanting to build with Codex.

## 4. Scientific model and assumptions

Single opaque planetary disc, spherical uniformly bright solar-like star, circular edge-on orbit, no stellar variability (other than the measurement noise model), no light contamination or limb darkening. The observer sees the planet only as blocked stellar light.

- Normalized stellar radius: 1. Adopt physical solar-like values M★ = 1.98847 × 10³⁰ kg, R★ = 6.957 × 10⁸ m. Use G = 6.67430 × 10⁻¹¹ m³ kg⁻¹ s⁻². Neglect the planet's mass for the Keplerian orbit.
- Radius ratio k = Rp/R★. Input range 0.03–0.20; include k = 0 as a no-planet validation control. Depth at full central overlap: δ = k².
- Period P: 2–8 days, default 4 days. Derive orbital radius using a³ = GM★P²/(4π²); convert P to seconds. For θ = 2π(t − t₀)/P, projected separation in stellar-radius units is |(a/R★) sin θ|. The planet is foreground only when cos θ > 0.
- Compute continuous circle-overlap area A(z,k) (including no/partial/full overlap). Ideal normalized flux F = 1 − A/π when foreground; otherwise F = 1.
- Time in days; default observation window 0–20 days, cadence 10 minutes, inclusive endpoints; default t₀ = 1.25 days. The inferred candidate period is the separation between consecutive true transit centers if those are identified by the learner.
- Add independent zero-mean Gaussian measurement noise with standard deviation σ = noise_ppm / 10⁶, using a specified seeded generator. Example range 0–5000 ppm. Do not clamp noisy flux to [0,1]: measurements may exceed the normalized baseline.
- Treat radius ratio as recoverable from a measured full-transit depth via k ≈ √δ, subject to the model assumptions. Radius in stellar-radius units is not mass; an absolute radius requires stellar radius information.
- Visual frame and light curve must share the same underlying forward model, not independently fabricated trajectories or curves.

System parameters, visual scale, actual noise units and assumptions must be explicit. There is no claim of confirming an actual exoplanet: all observations are synthetic. Transit-like signals can have other explanations; absence of a detected transit is not proof of absence of a planet.

Reference for the transit method: NASA Science, [What's a transit?](https://science.nasa.gov/exoplanets/whats-a-transit/) and [Exoplanet Watch background](https://science.nasa.gov/citizen-science/exoplanet-watch/background/). The geometric model above is an educational simplification, not a fit to these sources' data.

## 5. Learner journey

1. **Explore:** predict how doubling k changes depth, then test it. Change P and inspect the recurrence. Increase noise and inspect the data.
2. **Investigate target MR-003:** inspect only noisy brightness measurements. Record an estimated depth and period (or state insufficient evidence); calculate the inferred radius ratio using the depth relation. No automated answer and no truth overlay before reveal.
3. **Reveal:** compare estimates to known synthetic values. Show errors, the true model curve and a short explanation of what additional information would be required for a real candidate.

Use one fixed, reproducible mystery target, initially proposed k = 0.075, P = 4.5 d, σ = 1000 ppm, t₀ = 1.25 d; select and document its seed. Validate the challenge is genuinely solvable before release. Hiding truth is pedagogical, not a security guarantee; it may exist in the source code.

## 6. Compact research experiment

**Question:** How does increased photometric noise affect estimation of a planet-to-star radius ratio when transit timing is known?

Use the same fixed system across three noise levels (0, 1000, 5000 ppm) and ten deterministic seeds per level (30 rows), 20-day window, same cadence. Estimate depth from mean out-of-transit flux minus mean fully in-transit flux, using ground-truth windows solely for this controlled experiment; exclude partial-overlap points. Estimate k = √max(0, estimated depth). Retain unclipped depth and note when a non-positive depth was clipped; report radius-ratio bias and RMSE per noise level.

This is oracle-assisted parameter recovery, not a blind detection benchmark or a real telescope performance assessment. Record actual results, not anticipated outcomes. Avoid claiming a general detection threshold.

## 7. Engineering and reproducibility

Use vanilla JavaScript ES modules, a minimal Vite frontend, and Node's built-in test runner. Share one dependency-light deterministic science module between browser, tests and a Node experiment script. Plot with lightweight SVG or Canvas; no framework or backend is necessary. Local development commands should be documented; commit dependency lockfile when a frontend dependency is added. Build must support static hosting; no paid services or cloud runtime are needed.

Use explicit units, pure scientific functions, isolated seeded noise and reproducible configuration. Keep dependencies small and repository structure easy for a beginner to navigate. Test the forward model before building the UI.

## 8. Bounded Codex roadmap

| Work order | Deliverable | Review gate |
|---|---|---|
| WO-001 | Deterministic scientific core and tests | Physics, units, invariants, reproducibility |
| WO-002 | Polished observatory UI and interactive exploration | Data–animation consistency, visual quality, accessibility |
| WO-003 | Mystery target and learner investigation | No premature truth leakage through the UI; solvability and feedback |
| WO-004 | Mini-experiment, validation, documentation and release preparation | Reproducible results, build, scope, limitations, attribution |

Issue work orders one at a time. Review Codex's actual changes and test evidence before moving forward. Record meaningful human decisions, fixes and verification; do not imply that Codex worked autonomously or that outputs were validated if they were not.

## 9. Publication

Prepare the README and DEV tutorial around four substantive skills: translating physics into code, testing scientific invariants, linking computation to an interactive experience, and exercising judgment when interpreting uncertain evidence.

Proposed licensing, subject to final confirmation: MIT for code; CC BY 4.0 for original documentation and original figures where rights allow; document third-party asset licenses and attribution separately. Disclose AI-assisted development and illustrations accurately. Do not publish unverified research claims or fabricate experiment logs. Keep the final repository lean.
