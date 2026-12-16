// Render interpolation is separate from simulation so collision positions stay exact.
export let interpolationAlpha = 1;
export function setInterpolationAlpha(alpha) {
  interpolationAlpha = Math.max(0, Math.min(1, alpha));
}
