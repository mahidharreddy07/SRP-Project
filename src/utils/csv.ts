import { summariseCutList } from './nestingOptimizer';
import type { Cluster, Estimate, JobOrder, ProductTemplate } from '../types/workshop';

type Cell = string | number;

const escape = (c: Cell): string => {
  const s = typeof c === 'number' ? (Number.isFinite(c) ? String(c) : '') : c;
  // Neutralise spreadsheet formula injection from user-entered text (customer names etc.).
  const safe = /^[=+\-@\t\r]/.test(s) && Number.isNaN(Number(s)) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export function toCsv(rows: Cell[][]): string {
  // UTF-8 BOM so Excel renders Telugu and ₹ correctly.
  return '\uFEFF' + rows.map((r) => r.map(escape).join(',')).join('\r\n');
}

export function downloadText(filename: string, content: string, mime = 'text/csv;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Bill of materials + cut list + costing as one CSV. */
export function bomCsv(args: { estimate: Estimate; template: ProductTemplate; cluster: Cluster; gradeName: string }): string {
  const { estimate: e, template: t, cluster: c, gradeName } = args;
  const q = e.quote;
  const rows: Cell[][] = [
    ['KalaCraft // FabOS — BOM export'],
    ['Product', t.name.en],
    ['Cluster', c.name.en],
    ['Material grade', gradeName],
    ['Quantity', e.quantity],
    ['Overall size', e.build.geometry.overall],
    ['Generated', new Date().toISOString()],
    [],
    ['Section', 'Item', 'Specification', 'Qty', 'Unit', 'Rate (INR)', 'Amount (INR)'],
  ];
  for (const m of q.materialLines) {
    rows.push(['Material (gross)', m.label, `${m.spec}; net ${r2(m.qNet)} ${m.unit} + ${r2(m.wastePct * 100)}% wastage`, r2(m.qGross), m.unit, r2(m.rate), r2(m.amount)]);
  }
  for (const k of q.consumableLines) rows.push(['Consumable', k.label.en, k.basisLabel, r2(k.qty), '', r2(k.rate), r2(k.amount)]);
  for (const l of q.labourLines) rows.push(['Labour', l.label.en, '', r2(l.hours), 'h', r2(q.labourRate), r2(l.hours * q.labourRate)]);
  rows.push(
    ['Total', 'Direct cost', '', '', '', '', r2(q.directCost)],
    ['Total', `Overhead ${r2(q.overheadPct * 100)}%`, '', '', '', '', r2(q.overhead)],
    ['Total', 'Break-even', '', '', '', '', r2(q.breakEven)],
    ['Total', `Recommended quote (margin ${r2(q.marginPct * 100)}%)`, '', '', '', '', q.quote],
    ['Total', 'Quote per unit', '', '', '', '', r2(q.unitQuote)],
    [],
    ['Cut list', 'Piece', 'Stock group', 'Length (mm)', 'Qty'],
  );
  for (const n of e.nesting) {
    for (const p of summariseCutList(n.result.bars)) rows.push(['Cut list', p.label, n.group.label, r2(p.lengthMm), p.qty]);
  }
  rows.push([], ['Nesting', 'Stock group', 'Bars', 'Yield %', 'Kerf (mm)', 'Reusable off-cut (mm)', 'Scrap (mm)']);
  for (const n of e.nesting) {
    rows.push(['Nesting', n.group.label, n.result.barCount, r2(n.result.effectiveYield * 100), r2(n.result.kerfMm), r2(n.result.reusableMm), r2(n.result.scrapMm + n.result.trimMm)]);
  }
  return toCsv(rows);
}

export function ledgerCsv(orders: JobOrder[]): string {
  const rows: Cell[][] = [
    ['Order', 'Customer', 'Phone', 'Product', 'Qty', 'Status', 'Quote (INR)', 'Margin %', 'Lead (days)', 'Created', 'Due', 'Notes'],
  ];
  for (const o of orders) {
    rows.push([o.id, o.customer, o.phone, o.templateName.en, o.inputs.quantity, o.status, o.quotedTotal, r2(o.quotedMargin * 100), o.leadTimeDays, o.createdAt.slice(0, 10), o.dueAt.slice(0, 10), o.notes]);
  }
  return toCsv(rows);
}

export const safeFilename = (s: string) => s.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase();
