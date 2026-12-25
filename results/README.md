# Radius ratio recovery experiment

This controlled experiment asks how added photometric noise changes recovery of the planet-to-star radius ratio when transit timing and geometry are already known. Run `npm run experiment` (`npm.cmd run experiment` in PowerShell) to regenerate [all 30 runs](radius_recovery_runs.csv) and the [three-row summary](radius_recovery_summary.csv).

The fixed synthetic system has true radius ratio 0.075, period 4.5 days, transit epoch 1.25 days, a 0–20 day inclusive observation window, and 10-minute cadence (2,881 samples). The script uses the existing seeded forward model at 0, 1,000, and 5,000 ppm Gaussian noise standard deviation, with integer seeds 1–10 at every level. Seeds are paired across noise levels. Each run has 85 fully in-transit and 2,786 out-of-transit samples; 10 ingress/egress samples are excluded.

For each sample, the model's noiseless geometry determines its group. A foreground planet fully inside the stellar disc is in transit. A planet behind the star or with no disc overlap is out of transit. Partial overlap is excluded even if noisy flux resembles the baseline. From *measured* flux, the estimator computes mean out-of-transit flux minus mean fully in-transit flux as a signed depth fraction, then estimates radius ratio as `sqrt(max(0, estimated depth))`. It retains the signed raw depth and flags non-positive depths that require the zero clamp. Bias is the mean of `(estimated ratio − 0.075)`; RMSE is the square root of the mean squared signed error. These are dimensionless radius ratios; noise is in parts per million of normalized flux.

| Noise σ (ppm) | Runs | Mean ratio estimate | Bias | RMSE | Non-positive depth clamps |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 0 | 10 | 0.075000 | ≈ −5.23 × 10⁻¹⁵ | ≈ 5.23 × 10⁻¹⁵ | 0 |
| 1,000 | 10 | 0.074829 | −0.000171 | 0.000662 | 0 |
| 5,000 | 10 | 0.074085 | −0.000915 | 0.003371 | 0 |

The zero-noise difference is approximately 5.23 × 10⁻¹⁵, within a 10⁻¹² floating-point tolerance. In this fixed seed set, RMSE rises with noise. This is an oracle-assisted parameter-recovery exercise: the estimator knows the transit windows and the model geometry, and averages measurements across multiple events. The results are conditional on this toy system, cadence, sample selection, seed set, and independent Gaussian noise. Paired seeds are not independent samples across conditions. These results establish neither a real-world detection threshold nor confirmation of a planet, and they use no authentic observations.

The run CSV records the configuration, seed, total and selected sample counts, observed group means, true and signed estimated depth fractions, clamp flag, true and estimated ratios, and signed error. The summary CSV has one row per noise level. Both files are written in fixed order with 17 significant digits for non-integer numbers.
