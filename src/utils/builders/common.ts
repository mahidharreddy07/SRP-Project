import type { DrawView, ProductTemplate, ParamValues } from '../../types/workshop';

export interface BuildContext {
  gradeId: string;
}

export const round1 = (n: number) => Math.round(n * 10) / 10;
export const round2 = (n: number) => Math.round(n * 100) / 100;

/** Compact millimetre text for drawing callouts: 1500, 12.5, 1.6 */
export function mm(n: number): string {
  const r = Math.abs(n) < 100 ? round1(n) : Math.round(n);
  return String(r);
}

export function emptyView(id: string, title: string): DrawView {
  return { id, title, rects: [], lines: [], dims: [], notes: [] };
}

export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Read a numeric parameter with template-default fallback. */
export function pv(t: ProductTemplate, p: ParamValues, key: string): number {
  const v = p[key];
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  const def = t.params.find((d) => d.key === key);
  return def ? def.default : 0;
}
