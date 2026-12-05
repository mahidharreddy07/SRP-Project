/**
 * localStorage persistence with defensive sanitisation: whatever is in storage
 * (old schema, hand-edited, corrupted) is repaired into a valid state on load.
 */
import { useEffect, useRef, useState } from 'react';
import {
  CLUSTERS,
  CLUSTER_BY_ID,
  DEFAULT_MARGIN_PCT,
  MATERIALS,
  TEMPLATES,
  TEMPLATE_BY_ID,
  WASTAGE_FACTORS,
  CONSUMABLES,
  STOCK_CLASS_META,
  defaultRateCard,
} from '../data/presets';
import {
  ORDER_STATUSES,
  type ConfigState,
  type JobOrder,
  type LedgerState,
  type LengthUnit,
  type OrderStatus,
  type RateCard,
  type StockClassId,
} from '../types/workshop';
import { sanitizeMargin, sanitizeParams, sanitizeQuantity } from './estimationEngine';

export const KEYS = {
  rateCard: 'kalacraft.rateCard.v1',
  config: 'kalacraft.config.v1',
  ledger: 'kalacraft.ledger.v1',
  lang: 'kalacraft.lang.v1',
} as const;

export function loadJSON<T>(key: string, sanitize: (raw: unknown) => T): T {
  try {
    const txt = window.localStorage.getItem(key);
    return sanitize(txt ? JSON.parse(txt) : undefined);
  } catch {
    return sanitize(undefined);
  }
}

export function saveJSON(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false; // private mode / quota — the app keeps working in memory
  }
}

/** useState that mirrors to localStorage. */
export function usePersistentState<T>(key: string, sanitize: (raw: unknown) => T) {
  const [state, setState] = useState<T>(() => loadJSON(key, sanitize));
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    saveJSON(key, state);
  }, [key, state]);
  return [state, setState] as const;
}

/* ------------------------------------------------------------------ */
/* Sanitisers                                                           */
/* ------------------------------------------------------------------ */

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const nonNeg = (x: unknown, fallback: number) => (isNum(x) && x >= 0 ? x : fallback);

export function sanitizeRateCard(raw: unknown): RateCard {
  const rc = defaultRateCard();
  if (!isObj(raw)) return rc;

  if (isObj(raw.materialRates)) for (const m of MATERIALS) rc.materialRates[m.id] = nonNeg(raw.materialRates[m.id], rc.materialRates[m.id]);
  if (isObj(raw.wastage)) {
    for (const w of WASTAGE_FACTORS) {
      const dom = raw.wastage[w.domain];
      if (isObj(dom)) {
        const v = dom[w.id];
        rc.wastage[w.domain][w.id] = isNum(v) && v >= 0 && v <= 1 ? v : rc.wastage[w.domain][w.id];
      }
    }
  }
  if (isObj(raw.consumableRates)) for (const c of CONSUMABLES) rc.consumableRates[c.id] = nonNeg(raw.consumableRates[c.id], rc.consumableRates[c.id]);
  if (isObj(raw.labourRates)) for (const c of CLUSTERS) rc.labourRates[c.id] = nonNeg(raw.labourRates[c.id], rc.labourRates[c.id]);
  if (isObj(raw.overheadPct)) {
    for (const d of ['steel', 'timber', 'textile'] as const) {
      const v = raw.overheadPct[d];
      rc.overheadPct[d] = isNum(v) && v >= 0 && v <= 1 ? v : rc.overheadPct[d];
    }
  }
  if (isObj(raw.stock)) {
    for (const k of Object.keys(STOCK_CLASS_META) as StockClassId[]) {
      const s = raw.stock[k];
      if (!isObj(s)) continue;
      const d = rc.stock[k];
      const len = isNum(s.lengthMm) && s.lengthMm >= 100 ? s.lengthMm : d.lengthMm;
      rc.stock[k] = {
        lengthMm: len,
        kerfMm: nonNeg(s.kerfMm, d.kerfMm),
        endTrimMm: Math.min(nonNeg(s.endTrimMm, d.endTrimMm), len - 1),
        minReusableMm: nonNeg(s.minReusableMm, d.minReusableMm),
      };
    }
  }
  if (isNum(raw.marginFloorPct) && raw.marginFloorPct >= 0 && raw.marginFloorPct <= 0.6) rc.marginFloorPct = raw.marginFloorPct;
  if (isNum(raw.thumbRulePct) && raw.thumbRulePct >= 0 && raw.thumbRulePct <= 1) rc.thumbRulePct = raw.thumbRulePct;
  return rc;
}

export function defaultConfig(): ConfigState {
  const cluster = CLUSTERS[0];
  const t = TEMPLATE_BY_ID[cluster.templateIds[0]];
  return {
    clusterId: cluster.id,
    templateId: t.id,
    quantity: 1,
    marginPct: DEFAULT_MARGIN_PCT,
    dimUnit: t.defaultUnit,
    paramsByTemplate: {},
    gradeByTemplate: {},
  };
}

export function sanitizeConfig(raw: unknown): ConfigState {
  const base = defaultConfig();
  if (!isObj(raw)) return base;
  const cluster = typeof raw.clusterId === 'string' ? CLUSTER_BY_ID[raw.clusterId] : undefined;
  const c = cluster ?? CLUSTER_BY_ID[base.clusterId];
  const tid = typeof raw.templateId === 'string' && c.templateIds.includes(raw.templateId) ? raw.templateId : c.templateIds[0];
  const unit: LengthUnit = raw.dimUnit === 'mm' || raw.dimUnit === 'ft' || raw.dimUnit === 'm' ? raw.dimUnit : TEMPLATE_BY_ID[tid].defaultUnit;

  const paramsByTemplate: ConfigState['paramsByTemplate'] = {};
  const gradeByTemplate: ConfigState['gradeByTemplate'] = {};
  for (const t of TEMPLATES) {
    const rawP = isObj(raw.paramsByTemplate) ? raw.paramsByTemplate[t.id] : undefined;
    if (isObj(rawP)) paramsByTemplate[t.id] = sanitizeParams(t, rawP as Record<string, number>);
    const g = isObj(raw.gradeByTemplate) ? raw.gradeByTemplate[t.id] : undefined;
    if (typeof g === 'string' && t.gradeIds.includes(g)) gradeByTemplate[t.id] = g;
  }
  return {
    clusterId: c.id,
    templateId: tid,
    quantity: sanitizeQuantity(isNum(raw.quantity) ? raw.quantity : 1),
    marginPct: sanitizeMargin(isNum(raw.marginPct) ? raw.marginPct : DEFAULT_MARGIN_PCT),
    dimUnit: unit,
    paramsByTemplate,
    gradeByTemplate,
  };
}

const isStatus = (x: unknown): x is OrderStatus => typeof x === 'string' && (ORDER_STATUSES as readonly string[]).includes(x);
const isIso = (x: unknown): x is string => typeof x === 'string' && !Number.isNaN(new Date(x).getTime());

export function sanitizeLedger(raw: unknown): LedgerState {
  const empty: LedgerState = { nextSeq: 1, orders: [] };
  if (!isObj(raw) || !Array.isArray(raw.orders)) return empty;
  const orders: JobOrder[] = [];
  for (const o of raw.orders) {
    if (!isObj(o) || typeof o.id !== 'string' || !isStatus(o.status) || !isObj(o.inputs)) continue;
    const inp = o.inputs;
    const t = typeof inp.templateId === 'string' ? TEMPLATE_BY_ID[inp.templateId] : undefined;
    const cl = typeof inp.clusterId === 'string' ? CLUSTER_BY_ID[inp.clusterId] : undefined;
    if (!t || !cl || !isIso(o.createdAt)) continue;
    const created = o.createdAt;
    const lead = isNum(o.leadTimeDays) ? Math.max(1, Math.round(o.leadTimeDays)) : 1;
    orders.push({
      id: o.id,
      customer: typeof o.customer === 'string' ? o.customer.slice(0, 80) : '',
      phone: typeof o.phone === 'string' ? o.phone.slice(0, 15) : '',
      notes: typeof o.notes === 'string' ? o.notes.slice(0, 400) : '',
      status: o.status,
      createdAt: created,
      updatedAt: isIso(o.updatedAt) ? o.updatedAt : created,
      history: Array.isArray(o.history)
        ? o.history.filter((h): h is { status: OrderStatus; at: string } => isObj(h) && isStatus(h.status) && isIso(h.at))
        : [{ status: o.status, at: created }],
      inputs: {
        clusterId: cl.id,
        templateId: t.id,
        gradeId: typeof inp.gradeId === 'string' && t.gradeIds.includes(inp.gradeId) ? inp.gradeId : t.defaultGradeId,
        quantity: sanitizeQuantity(isNum(inp.quantity) ? inp.quantity : 1),
        marginPct: sanitizeMargin(isNum(inp.marginPct) ? inp.marginPct : DEFAULT_MARGIN_PCT),
        params: sanitizeParams(t, isObj(inp.params) ? (inp.params as Record<string, number>) : undefined),
      },
      templateName: t.name,
      quotedTotal: nonNeg(o.quotedTotal, 0),
      quotedMargin: isNum(o.quotedMargin) ? o.quotedMargin : 0,
      leadTimeDays: lead,
      dueAt: isIso(o.dueAt) ? o.dueAt : created,
    });
  }
  const maxSeq = orders.reduce((m, o) => Math.max(m, Number(o.id.replace(/\D/g, '')) || 0), 0);
  return { nextSeq: Math.max(isNum(raw.nextSeq) ? Math.round(raw.nextSeq) : 1, maxSeq + 1), orders };
}

export function sanitizeLang(raw: unknown): 'en' | 'te' {
  return raw === 'te' ? 'te' : 'en';
}
