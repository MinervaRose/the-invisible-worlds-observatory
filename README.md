# The Invisible Worlds Observatory

**MinervaRose Codex Labs · Mission 03**

Can a dimming star tell us about a world we cannot see? This browser laboratory connects a simple transit model to a light curve. In **Explore**, change a known system and watch its predicted and measured brightness. In **Investigate**, examine a fictional target's measurements, record a hypothesis, and choose when to reveal its synthetic generator.

All measurements are generated locally. There are no real telescope observations, external data downloads, accounts, or runtime services.


- **DEV Tutorial:** [How Do You Find an Invisible Planet? Building an Exoplanet Transit Laboratory with Codex](https://dev.to/minervarose/how-do-you-find-an-invisible-planet-building-an-exoplanet-transit-laboratory-with-codex-j0g)
- 

<img src="docs/images/observatory-blind.png" width="800" alt="Blind investigation view of a fictional luminous target beside its measured 20-day light curve; no planet or ideal model is shown." />


## Try the laboratory

Requirements: Node.js **20.19 or later within the 20.x series, or 22.12 or later**, with npm and a modern browser (matching the Vite 8.4.6 engine requirement in the dependency lockfile). From the repository root:

```sh
npm ci
npm run dev
npm test
npm run build
npm run experiment
```

Open the local address printed by Vite. The development server keeps running; stop it with Ctrl+C or open a second terminal before running the remaining commands. In PowerShell, use `npm.cmd` in place of `npm` if script execution policy blocks `npm.ps1`. The production build writes `dist/` with relative asset paths for static hosting.

Start with a prediction: if the planet-to-star radius ratio doubles, what happens to the full-transit depth? Compare the ideal curve with noisy measured points. Change the orbital period and look for the interval between repeated dips. Then try the blind target before revealing its known synthetic system. A recorded estimate is a hypothesis, not a grade.

## Model and interpretation

The model has one opaque planet, a uniformly bright solar-like star, and a circular edge-on orbit. It neglects planet mass, limb darkening, stellar variability, and contaminating light. Kepler's law sets orbital radius: `a³ = GM★P²/(4π²)`. The foreground discs' overlap area `A` sets normalized ideal flux `F = 1 − A/π` for a unit-radius star. At full overlap, depth fraction `δ = (Rp/R★)²`, so radius ratio `k ≈ √δ` when the assumptions apply.

Time is in days, cadence in minutes, flux is normalized to an unobscured baseline of 1, and Gaussian noise standard deviation is in parts per million (ppm) of flux: `σ = noise_ppm / 10⁶`. Noisy flux can exceed 1. The illustrations are schematic; the ideal curve and scene use the same forward model. A recurring dip supports a candidate explanation, while real confirmation would require additional validation and consideration of other causes.

NASA Science's [transit-method introduction](https://science.nasa.gov/exoplanets/whats-a-transit/) and [Exoplanet Watch background](https://science.nasa.gov/citizen-science/exoplanet-watch/background/) provide conceptual context. This educational geometry and all plotted data are locally generated; no NASA data or imagery is used.

## Compact experiment

**Spoiler notice:** This section and the linked experimental outputs disclose the mystery target's true radius ratio. Try Investigate first if you want to solve it without knowing the answer.

How does noise affect radius ratio recovery when the transit windows and geometry are known? The [protocol and limitations](results/README.md) describe 30 deterministic runs: one fixed system, three noise levels (0, 1,000, 5,000 ppm), and paired seeds 1–10. The estimator subtracts mean fully in-transit measured flux from mean out-of-transit measured flux, excludes partial-overlap points using noiseless geometry, and computes `√max(0, depth)`.

| Noise σ (ppm) | Runs | Mean estimated k | Bias (estimated − true) | RMSE | Clamps |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 0 | 10 | 0.075000 | ≈ −5.23 × 10⁻¹⁵ | ≈ 5.23 × 10⁻¹⁵ | 0 |
| 1,000 | 10 | 0.074829 | −0.000171 | 0.000662 | 0 |
| 5,000 | 10 | 0.074085 | −0.000915 | 0.003371 | 0 |

In this seed set, RMSE rises with noise. The zero-noise result agrees with the true ratio 0.075 within floating-point tolerance. This is oracle-assisted recovery across multiple transits, not blind detection or a real-world performance threshold. See the [run CSV](results/radius_recovery_runs.csv) and [summary CSV](results/radius_recovery_summary.csv) for unrounded values.

## Repository and validation

- `src/science/`: deterministic transit geometry, light curve, and seeded noise.
- `src/ui/`, `src/main.js`, `src/style.css`, `index.html`: views and interaction.
- `scripts/run-experiment.js`, `results/`: estimator, output files, protocol.
- `tests/`: Node tests for science, UI data, investigation, and experiment logic.
- `M03_Project_Bible.md`, `M03_WO-001.md` through `M03_WO-004.md`: original specification and bounded work orders.

Validation in Codex's local development environment: `npm.cmd test` passed 27/27 tests; `npm.cmd run build` succeeded; `npm.cmd run experiment` wrote 30 run rows and three summary rows, unchanged on a second run. Codex reported headless Microsoft Edge checks of blind concealment, the focused central-transit reveal, and restart at desktop and 375 px mobile widths.

A separate ChatGPT-assisted review of the completed repository on 25 December 2026 inspected the source and final screenshots, reran all 27 tests, regenerated both CSV files byte-for-byte, and independently cross-checked sample-window counts and experimental bias/RMSE using Python. The production build was verified in Codex's local environment rather than independently rebuilt during this secondary review, where the Vite dependency was unavailable.

## Development and AI assistance

This project was directed by Sabrina Palis (MinervaRose) in collaboration with ChatGPT and Codex, using a project bible and four bounded work orders. ChatGPT contributed to specification, design review and secondary validation; Codex implemented the software and tests. The author reviewed the proposed approach, intermediate implementation reports and screenshots and accepted the final version as presented. The work orders preserve the development sequence, design decisions, and acceptance criteria.

## License and attribution

- **Code:** Original source code, scripts, tests, and build configuration are released under the [MIT License](LICENSE).
- **Documentation and original research figures:** Original project documentation, work orders, screenshots/figures and generated experimental tables and CSV outputs are released under [Creative Commons Attribution 4.0 International (CC BY 4.0)](LICENSE-DOCS.md), to the extent that the author holds the relevant rights.
- Third-party dependencies and referenced materials retain their own licenses. The original software illustrations and synthetic data do not use NASA images or telescope measurements.

Suggested attribution: Sabrina Palis (MinervaRose), *The Invisible Worlds Observatory — MinervaRose Codex Labs, Mission 03* (2026). Include a link to this repository and the applicable license, and indicate any changes when reusing the documentation or figures.
