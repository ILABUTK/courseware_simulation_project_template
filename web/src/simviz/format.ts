/** Format a simulated time or measure for display: 2 decimals below 100, otherwise 1. */
export function formatTime(x: number | null | undefined): string {
  if (x === null || x === undefined || Number.isNaN(x)) return '–';
  if (!Number.isFinite(x)) return '∞';
  return Math.abs(x) < 100 ? x.toFixed(2) : x.toFixed(1);
}
