/**
 * 1D stock-nesting optimiser — First-Fit Decreasing (FFD) bin packing.
 *
 * Layout of one stock piece (all in mm):
 *
 *   | end trim | piece | kerf | piece | kerf | ... | piece | final kerf | off-cut |
 *
 * Invariant (checked in the unit tests) for every bar:
 *   stockLength = trim + utilised + kerf + off-cut
 *
 * A saw kerf is lost *between* consecutive pieces and once more after the last
 * piece when material remains (the cut that frees the off-cut). If the last piece
 * ends exactly on the bar end, no final cut is needed.
 */
import type {
  BarSegment,
  NestParams,
  NestPieceInput,
  NestResult,
  NestedPiece,
  StockBar,
} from '../types/workshop';

const EPS = 1e-6;
const MAX_PIECES = 20000;

interface WorkingBar {
  pieces: NestedPiece[];
  sumLen: number;
  stockLengthMm: number;
}

/** Length occupied by `n` pieces of total length `sumLen`, including inter-piece kerfs. */
const occupied = (sumLen: number, n: number, kerf: number) =>
  n === 0 ? 0 : sumLen + kerf * (n - 1);

export function nestFFD(input: NestPieceInput[], params: NestParams): NestResult {
  const stockLength = Math.max(1, params.stockLengthMm);
  const kerf = Math.max(0, params.kerfMm);
  const trim = Math.max(0, Math.min(params.endTrimMm, stockLength - 1));
  const minReusable = Math.max(0, params.minReusableMm);
  const usable = stockLength - trim;

  // Expand quantities into individual pieces.
  const expanded: NestedPiece[] = [];
  for (const p of input) {
    const qty = Math.max(0, Math.floor(p.qty));
    for (let i = 0; i < qty && expanded.length < MAX_PIECES; i++) {
      if (p.lengthMm > 0) expanded.push({ pieceId: p.id, label: p.label, lengthMm: p.lengthMm });
    }
  }

  // FFD: longest first (stable tie-break on label keeps output deterministic).
  expanded.sort((a, b) => b.lengthMm - a.lengthMm || a.label.localeCompare(b.label));

  const oversized: NestedPiece[] = [];
  const bars: WorkingBar[] = [];

  for (const piece of expanded) {
    if (piece.lengthMm > usable + EPS) {
      oversized.push(piece);
      continue;
    }
    let placed = false;
    for (const bar of bars) {
      const n = bar.pieces.length;
      const next = occupied(bar.sumLen, n, kerf) + kerf + piece.lengthMm;
      if (next <= usable + EPS) {
        bar.pieces.push(piece);
        bar.sumLen += piece.lengthMm;
        placed = true;
        break;
      }
    }
    if (!placed) {
      bars.push({ pieces: [piece], sumLen: piece.lengthMm, stockLengthMm: stockLength });
    }
  }

  // Warp-style stock: the emptiest beam is set up to the exact length required.
  if (params.cutToOrder && bars.length > 0) {
    let emptiest = bars[0];
    for (const b of bars) {
      if (occupied(b.sumLen, b.pieces.length, kerf) < occupied(emptiest.sumLen, emptiest.pieces.length, kerf)) {
        emptiest = b;
      }
    }
    emptiest.stockLengthMm = trim + occupied(emptiest.sumLen, emptiest.pieces.length, kerf);
  }

  const finished: StockBar[] = bars.map((bar, index) => finishBar(bar, index, trim, kerf, minReusable));

  // Lower bound on bar count (continuous relaxation incl. kerf).
  const totalPieceLen = expanded.reduce((s, p) => (p.lengthMm <= usable + EPS ? s + p.lengthMm + kerf : s), 0);
  const lowerBoundBars = totalPieceLen > 0 ? Math.ceil((totalPieceLen - EPS) / (usable + kerf)) : 0;

  const totalStockMm = sum(finished, (b) => b.stockLengthMm);
  const utilizedMm = sum(finished, (b) => b.utilizedMm);
  const kerfMm = sum(finished, (b) => b.kerfMm);
  const trimMm = sum(finished, (b) => b.trimMm);
  const reusableBars = finished.filter((b) => b.offcutClass === 'reusable');
  const reusableMm = sum(reusableBars, (b) => b.offcutMm);
  const scrapMm = sum(
    finished.filter((b) => b.offcutClass === 'scrap'),
    (b) => b.offcutMm,
  );
  const consumed = totalStockMm - reusableMm;

  return {
    bars: finished,
    oversized,
    barCount: finished.length,
    lowerBoundBars,
    totalStockMm,
    utilizedMm,
    kerfMm,
    trimMm,
    reusableMm,
    reusableCount: reusableBars.length,
    scrapMm,
    rawYield: totalStockMm > 0 ? utilizedMm / totalStockMm : 0,
    effectiveYield: consumed > EPS ? utilizedMm / consumed : 0,
  };
}

function finishBar(bar: WorkingBar, index: number, trim: number, kerf: number, minReusable: number): StockBar {
  const n = bar.pieces.length;
  const occ = occupied(bar.sumLen, n, kerf);
  const remaining = Math.max(0, bar.stockLengthMm - trim - occ);
  const hasOffcut = remaining > EPS;
  const finalKerf = hasOffcut ? Math.min(kerf, remaining) : 0;
  const offcut = hasOffcut ? remaining - finalKerf : 0;
  const interKerf = kerf * Math.max(0, n - 1);
  const offcutClass: StockBar['offcutClass'] =
    offcut <= EPS ? 'none' : offcut >= minReusable ? 'reusable' : 'scrap';

  const segments: BarSegment[] = [];
  if (trim > 0) segments.push({ type: 'trim', lengthMm: trim });
  bar.pieces.forEach((p, i) => {
    segments.push({ type: 'piece', lengthMm: p.lengthMm, pieceId: p.pieceId, label: p.label });
    const isLast = i === n - 1;
    const k = isLast ? finalKerf : kerf;
    if (k > EPS) segments.push({ type: 'kerf', lengthMm: k });
  });
  if (offcut > EPS) segments.push({ type: offcutClass === 'reusable' ? 'reusable' : 'scrap', lengthMm: offcut });

  return {
    index: index + 1,
    stockLengthMm: bar.stockLengthMm,
    pieces: bar.pieces,
    utilizedMm: bar.sumLen,
    kerfMm: interKerf + finalKerf,
    trimMm: trim,
    offcutMm: offcut,
    offcutClass,
    segments,
  };
}

function sum<T>(arr: T[], f: (t: T) => number): number {
  let s = 0;
  for (const a of arr) s += f(a);
  return s;
}

/** Aggregate pieces with identical (id, length) for the cut-list table. */
export function summariseCutList(bars: StockBar[]): { label: string; lengthMm: number; qty: number }[] {
  const map = new Map<string, { label: string; lengthMm: number; qty: number }>();
  for (const b of bars) {
    for (const p of b.pieces) {
      const key = `${p.pieceId}|${p.lengthMm}`;
      const e = map.get(key);
      if (e) e.qty += 1;
      else map.set(key, { label: p.label, lengthMm: p.lengthMm, qty: 1 });
    }
  }
  return [...map.values()].sort((a, b) => b.lengthMm - a.lengthMm);
}
