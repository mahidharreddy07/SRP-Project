import type { LengthUnit } from '../types/workshop';

const MM_PER: Record<LengthUnit, number> = { mm: 1, ft: 304.8, m: 1000 };

export const toUnit = (mm: number, unit: LengthUnit): number => mm / MM_PER[unit];
export const fromUnit = (v: number, unit: LengthUnit): number => v * MM_PER[unit];

/** Decimal places shown for each display unit. */
export const unitDecimals = (unit: LengthUnit): number => (unit === 'mm' ? 0 : unit === 'ft' ? 2 : 3);

/** Format a canonical mm length in the chosen unit, e.g. "9.84 ft". */
export function formatLength(mm: number, unit: LengthUnit, withUnit = true): string {
  const v = toUnit(mm, unit);
  const s = v.toFixed(unitDecimals(unit));
  return withUnit ? `${s} ${unit}` : s;
}

/** Feet-and-inches text for a mm length, e.g. 9′ 10″ — handy for carpenters. */
export function feetInches(mm: number): string {
  const totalIn = Math.round(mm / 25.4);
  const ft = Math.floor(totalIn / 12);
  const inch = totalIn - ft * 12;
  return `${ft}′ ${inch}″`;
}
