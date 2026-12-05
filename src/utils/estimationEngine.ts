/**
 * Parametric estimation engine.
 *
 *   Q_net    = Σ cut lengths × section mass/volume per metre (+ lump items)
 *   Q_gross  = Q_net × (1 + w)             w = Σ wastage factors of the domain
 *   Material = Q_gross × P_material
 *   Cost     = (Q_gross × P_material) + C_consumables + (T_labor × R_labor)
 *   Break-even = Cost × (1 + overhead)
 *   Quote    = Break-even / (1 − margin)   (rounded up to a whole ₹5 / ₹10)
 *
 * The same cut list also feeds the FFD nesting optimiser; its *observed* scrap is
 * compared against the allowance `w` so the owner can see if the allowance is too lean.
 */
import {
  CLUSTER_BY_ID,
  CONSUMABLES,
  FAIR_WAGE_FLOOR_PER_HR,
  PRODUCTIVE_HOURS_PER_DAY,
  STOCK_CLASS_META,
  TEMPLATE_BY_ID,
} from '../data/presets';
import type {
  Cluster,
  ConsumableLine,
  Estimate,
  GroupNest,
  Issue,
  LabourLine,
  MaterialLine,
  NestParams,
  ParamValues,
  ProductTemplate,
  QuoteBreakdown,
  RateCard,
  DomainId,
} from '../types/workshop';
import { buildTemplate } from './builders';
import { nestFFD } from './nestingOptimizer';

export interface EstimateInput {
  template: ProductTemplate;
  cluster: Cluster;
  rateCard: RateCard;
  params: ParamValues;
  gradeId: string;
  quantity: number;
  /** Target margin on selling price, fraction (0.2 = 20 %). */
  marginPct: number;
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Round a quote up to a shop-friendly figure: ₹5 below ₹1,000, else ₹10. */
export function roundQuote(x: number): number {
  if (!Number.isFinite(x) || x <= 0) return 0;
  const step = x < 1000 ? 5 : 10;
  return Math.ceil(x / step - 1e-9) * step;
}

/** Total wastage fraction w for a domain. */
export function wastageTotal(rc: RateCard, domain: DomainId): number {
  return Object.values(rc.wastage[domain] ?? {}).reduce((s, v) => s + (Number.isFinite(v) ? Math.max(0, v) : 0), 0);
}

/** Clamp / repair parameter values so the engine can never see NaN or out-of-range input. */
export function sanitizeParams(t: ProductTemplate, raw: ParamValues | undefined): ParamValues {
  const out: ParamValues = {};
  for (const d of t.params) {
    let v = raw?.[d.key];
    if (typeof v !== 'number' || !Number.isFinite(v)) v = d.default;
    if (d.kind === 'select' && d.options) {
      if (!d.options.some((o) => o.value === v)) {
        v = d.options.reduce((best, o) => (Math.abs(o.value - v!) < Math.abs(best.value - v!) ? o : best)).value;
      }
    } else {
      v = clamp(v, d.min, d.max);
      if (d.integer) v = Math.round(v);
    }
    out[d.key] = v;
  }
  return out;
}

export function sanitizeQuantity(q: number): number {
  return Number.isFinite(q) ? clamp(Math.round(q), 1, 500) : 1;
}

export function sanitizeMargin(m: number): number {
  return Number.isFinite(m) ? clamp(m, 0, 0.6) : 0.2;
}

export function estimate(input: EstimateInput): Estimate {
  const { template: t, cluster, rateCard: rc } = input;
  const params = sanitizeParams(t, input.params);
  const qty = sanitizeQuantity(input.quantity);
  const margin = sanitizeMargin(input.marginPct);
  const gradeId = t.gradeIds.includes(input.gradeId) ? input.gradeId : t.defaultGradeId;
  const issues: Issue[] = [];

  const build = buildTemplate(t, params, { gradeId });
  issues.push(...build.issues);
  const w = wastageTotal(rc, t.domain);
  const rateOf = (id: string) => {
    const r = rc.materialRates[id];
    return Number.isFinite(r) && r >= 0 ? r : 0;
  };

  /* ---------- Nesting + material lines ---------- */
  const nesting: GroupNest[] = [];
  const materialLines: MaterialLine[] = [];

  for (const g of build.groups) {
    const parts = build.parts.filter((p) => p.groupId === g.id);
    const pieces = parts.map((p) => ({ id: p.id, label: p.label, lengthMm: p.lengthMm, qty: p.qty * qty }));
    const conf = rc.stock[g.stockClass];
    const nestParams: NestParams = {
      stockLengthMm: conf.lengthMm,
      kerfMm: conf.kerfMm,
      endTrimMm: conf.endTrimMm,
      minReusableMm: conf.minReusableMm,
      cutToOrder: STOCK_CLASS_META[g.stockClass].cutToOrder,
    };
    const result = nestFFD(pieces, nestParams);
    const rate = rateOf(g.materialId);
    const perMm = (g.unitPerMetre / 1000);

    for (const o of result.oversized) {
      issues.push({
        level: 'error',
        message: `${o.label} (${Math.round(o.lengthMm)} mm) is longer than the usable stock length (${Math.round(conf.lengthMm - conf.endTrimMm)} mm) — a splice joint or longer stock is needed.`,
      });
    }

    const lossMm = result.kerfMm + result.trimMm + result.scrapMm;
    nesting.push({
      group: g,
      params: nestParams,
      result,
      ratePerUnit: rate,
      scrapValue: lossMm * perMm * rate,
      reusableValue: result.reusableMm * perMm * rate,
      purchasedQty: result.totalStockMm * perMm,
      consumedQty: (result.totalStockMm - result.reusableMm) * perMm,
    });

    const qNet = parts.reduce((s, p) => s + p.lengthMm * p.qty * qty, 0) * perMm;
    materialLines.push(line(g.id, g.label, g.spec, g.unit, qNet, w, rate));
  }

  for (const l of build.lumps) {
    materialLines.push(line(l.id, l.label, l.spec, l.unit, l.qtyPerUnit * qty, w, rateOf(l.materialId)));
  }

  /* ---------- Consumables ---------- */
  const consumableLines: ConsumableLine[] = [];
  for (const c of CONSUMABLES.filter((x) => x.domain === t.domain)) {
    const driverQty = (build.drivers[c.driver] ?? 0) * qty;
    if (driverQty <= 1e-9) continue;
    const rate = Math.max(0, rc.consumableRates[c.id] ?? 0);
    consumableLines.push({ id: c.id, label: c.name, basisLabel: c.basisLabel, qty: driverQty, rate, amount: driverQty * rate });
  }

  /* ---------- Labour ---------- */
  const labourRate = Math.max(0, rc.labourRates[cluster.id] ?? 0);
  const labourLines: LabourLine[] = build.labour.map((op) => ({
    id: op.id,
    label: op.label,
    hours: (op.minutesPerUnit * qty + op.minutesPerJob) / 60,
  }));
  const labourHours = labourLines.reduce((s, l) => s + l.hours, 0);

  /* ---------- Costing ---------- */
  const materialCost = sum(materialLines, (m) => m.amount);
  const consumableCost = sum(consumableLines, (c) => c.amount);
  const labourCost = labourHours * labourRate;
  const directCost = materialCost + consumableCost + labourCost;
  const overheadPct = Math.max(0, rc.overheadPct[t.domain] ?? 0);
  const overhead = directCost * overheadPct;
  const breakEven = directCost + overhead;
  const floorPct = clamp(rc.marginFloorPct, 0, 0.6);
  const quote = roundQuote(breakEven / (1 - margin));
  const floorPrice = roundQuote(breakEven / (1 - floorPct));
  const profit = quote - breakEven;
  const realisedMargin = quote > 0 ? profit / quote : 0;
  const maxDiscountPct = quote > 0 ? Math.max(0, 1 - floorPrice / quote) : 0;

  /* ---------- Manual thumb rule ---------- */
  const thumb = Math.max(0, rc.thumbRulePct);
  const manualMaterial = sum(materialLines, (m) => m.qNet * (1 + thumb) * m.rate);
  const manualDirect = manualMaterial + consumableCost + labourCost;
  const manualQuote = roundQuote((manualDirect * (1 + overheadPct)) / (1 - margin));

  /* ---------- Nesting telemetry ---------- */
  const consumedValue = sum(nesting, (n) => n.consumedQty * n.ratePerUnit);
  // Loom thrum (end trim of cut-to-order warp stock) is amortised across shared warps in
  // practice, so it is excluded from the "is the wastage allowance too lean?" check below.
  const checkValue = sum(nesting, (n) => {
    const trimMm = n.params.cutToOrder ? n.result.trimMm : 0;
    return (n.consumedQty - (trimMm / 1000) * n.group.unitPerMetre) * n.ratePerUnit;
  });
  const rawStockValue = sum(nesting, (n) => n.purchasedQty * n.ratePerUnit);
  const utilizedValue = sum(nesting, (n) => (n.result.utilizedMm / 1000) * (n.group.unitPerMetre) * n.ratePerUnit);
  const stockYield = consumedValue > 0 ? utilizedValue / consumedValue : 0;
  const rawStockYield = rawStockValue > 0 ? utilizedValue / rawStockValue : 0;
  const scrapLoss = sum(nesting, (n) => n.scrapValue);
  const reusableCredit = sum(nesting, (n) => n.reusableValue);
  const lumpCost = sum(
    materialLines.filter((m) => build.lumps.some((l) => l.id === m.id)),
    (m) => m.amount,
  );
  const nestedMaterialCost = consumedValue + lumpCost;

  const nestedNetValue = sum(nesting, (n) => {
    const ml = materialLines.find((m) => m.id === n.group.id);
    return (ml?.qNet ?? 0) * n.ratePerUnit;
  });
  const impliedWastePct = nestedNetValue > 0 ? checkValue / nestedNetValue - 1 : 0;
  const shortfallValue = Math.max(0, checkValue - nestedNetValue * (1 + w));

  /* ---------- Lead time ---------- */
  const crew = Math.max(1, cluster.crewSize);
  const workDays = labourHours / (crew * PRODUCTIVE_HOURS_PER_DAY);
  const leadTimeDays = Math.max(1, Math.ceil(cluster.queueDays + workDays + t.finishingDays - 1e-9));

  /* ---------- Guardrails ---------- */
  if (shortfallValue > 1) {
    issues.push({
      level: 'warn',
      message: `Nested stock consumption (+${(impliedWastePct * 100).toFixed(1)} %) exceeds the wastage allowance (${(w * 100).toFixed(1)} %). Raise wastage in the Rate Card or the job will erode margin.`,
    });
  }
  if (margin < floorPct - 1e-9) {
    issues.push({ level: 'warn', message: `Margin target ${(margin * 100).toFixed(0)} % is below your ${(floorPct * 100).toFixed(0)} % margin floor.` });
  }
  if (labourRate > 0 && labourRate < FAIR_WAGE_FLOOR_PER_HR) {
    issues.push({ level: 'warn', message: `Labour rate ₹${labourRate}/hr is below the ₹${FAIR_WAGE_FLOOR_PER_HR}/hr fair-wage reference used by this tool.` });
  }
  if (labourRate <= 0) issues.push({ level: 'warn', message: 'Labour rate is zero — quote ignores labour cost.' });

  const quoteBreakdown: QuoteBreakdown = {
    materialLines,
    consumableLines,
    labourLines,
    labourHours,
    labourRate,
    wastageTotal: w,
    materialCost,
    consumableCost,
    labourCost,
    directCost,
    overheadPct,
    overhead,
    breakEven,
    marginPct: margin,
    marginFloorPct: floorPct,
    floorPrice,
    quote,
    unitQuote: quote / qty,
    realisedMargin,
    profit,
    maxDiscountPct,
    manual: {
      thumbRulePct: thumb,
      materialCost: manualMaterial,
      directCost: manualDirect,
      quote: manualQuote,
      quoteDelta: manualQuote - quote,
      nestingSavings: manualMaterial - nestedMaterialCost,
    },
  };

  return {
    templateId: t.id,
    quantity: qty,
    gradeId,
    params,
    build,
    nesting,
    quote: quoteBreakdown,
    stockYield,
    rawStockYield,
    scrapLoss,
    reusableCredit,
    nestedMaterialCost,
    leadTimeDays,
    labourHours,
    allowanceCheck: { shortfallValue, impliedWastePct, allowancePct: w },
    issues,
  };
}

function line(id: string, label: string, spec: string, unit: 'kg' | 'CFT', qNet: number, w: number, rate: number): MaterialLine {
  const qGross = qNet * (1 + w);
  return { id, label, spec, unit, qNet, wastePct: w, qGross, rate, amount: qGross * rate };
}

function sum<T>(arr: T[], f: (t: T) => number): number {
  let s = 0;
  for (const a of arr) s += f(a);
  return s;
}

/** Convenience wrapper that resolves template / cluster from ids (used by ledger seeding & job cards). */
export function estimateByIds(args: {
  clusterId: string;
  templateId: string;
  rateCard: RateCard;
  params: ParamValues;
  gradeId: string;
  quantity: number;
  marginPct: number;
}): Estimate | null {
  const template = TEMPLATE_BY_ID[args.templateId];
  const cluster = CLUSTER_BY_ID[args.clusterId];
  if (!template || !cluster) return null;
  return estimate({ ...args, template, cluster });
}
