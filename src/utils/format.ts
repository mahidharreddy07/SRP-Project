const inr0 = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const inr2 = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** ₹ with Indian digit grouping, no decimals: ₹1,23,456 */
export const rupees = (n: number): string => `${n < 0 ? '−' : ''}₹${inr0.format(Math.abs(Math.round(Number.isFinite(n) ? n : 0)))}`;

/** ₹ with two decimals (unit rates). */
export const rupees2 = (n: number): string => `${n < 0 ? '−' : ''}₹${inr2.format(Math.abs(Number.isFinite(n) ? n : 0))}`;

export const num = (n: number, decimals = 2): string =>
  (Number.isFinite(n) ? n : 0).toLocaleString('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

export const pct = (fraction: number, decimals = 1): string =>
  `${((Number.isFinite(fraction) ? fraction : 0) * 100).toFixed(decimals)}%`;

export const days = (n: number): string => `${n} ${n === 1 ? 'day' : 'days'}`;

export function dateShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function addDays(iso: string, n: number): string {
  const d = new Date(iso);
  d.setDate(d.getDate() + n);
  return d.toISOString();
}
