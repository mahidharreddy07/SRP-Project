import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bi, Loc, tx, useLang } from '../data/i18n';
import type { Cluster, Estimate, OrderStatus, ParamDef, ProductTemplate } from '../types/workshop';
import { addDays, dateShort, num, rupees, rupees2 } from '../utils/format';
import { summariseCutList } from '../utils/nestingOptimizer';
import { feetInches } from '../utils/units';
import { ResponsiveDrawing } from './cad/DrawingView';
import { drawingNumber } from './cad/TitleBlock';

export interface JobCardData {
  estimate: Estimate;
  template: ProductTemplate;
  cluster: Cluster;
  gradeName: string;
  customer: string;
  phone: string;
  notes: string;
  orderId?: string;
  status?: OrderStatus;
  createdAt: string;
  /** Quote saved with the order, if different from today's re-pricing. */
  quotedTotal?: number;
}

function paramText(d: ParamDef, v: number): string {
  if (d.kind === 'select') return d.options?.find((o) => o.value === v)?.label ?? String(v);
  if (d.kind === 'length') return `${Math.round(v)} mm (${feetInches(v)})`;
  return `${v}${d.unit ? ' ' + d.unit : ''}`;
}

/** Plain-text job card for WhatsApp / SMS / clipboard. */
export function jobCardText(d: JobCardData): string {
  const e = d.estimate;
  const q = e.quote;
  const L: string[] = [];
  L.push(`KALACRAFT // FABOS — JOB CARD ${d.orderId ?? '(draft)'}`);
  L.push(`${d.template.name.en} / ${d.template.name.te}`);
  L.push(`Cluster: ${d.cluster.name.en}`);
  L.push(`Date: ${dateShort(d.createdAt)} · Ready in ~${e.leadTimeDays} days (${dateShort(addDays(d.createdAt, e.leadTimeDays))})`);
  if (d.customer) L.push(`Customer: ${d.customer}${d.phone ? ' · ' + d.phone : ''}`);
  L.push(`Material: ${d.gradeName} · Qty: ${e.quantity}`);
  L.push(`Size: ${e.build.geometry.overall}`);
  L.push('');
  L.push('SPECIFICATION');
  for (const p of d.template.params) L.push(`- ${p.label.en}: ${paramText(p, e.params[p.key])}`);
  L.push('');
  L.push('CUT LIST');
  for (const n of e.nesting) {
    L.push(`${n.group.label} (${n.result.barCount} × ${Math.round(n.params.stockLengthMm)} mm stock, yield ${(n.result.effectiveYield * 100).toFixed(1)}%)`);
    for (const c of summariseCutList(n.result.bars)) L.push(`  ${c.qty} × ${Math.round(c.lengthMm)} mm  ${c.label}`);
  }
  L.push('');
  L.push('MATERIAL');
  for (const m of q.materialLines) L.push(`- ${m.label}: ${num(m.qGross, 2)} ${m.unit}`);
  L.push('');
  L.push(`Labour: ${num(q.labourHours, 1)} h`);
  L.push(`QUOTE (ex-GST): ${rupees(q.quote)}${e.quantity > 1 ? ` (${rupees(q.unitQuote)} each)` : ''}`);
  if (d.notes) L.push(`Notes: ${d.notes}`);
  return L.join('\n');
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

export function JobCard({ data, onClose }: { data: JobCardData; onClose: () => void }) {
  const lang = useLang();
  const [copied, setCopied] = useState<null | boolean>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const { estimate: e, template: t, cluster } = data;
  const q = e.quote;
  const main = e.build.geometry.views[0];
  const root = document.getElementById('print-root');

  useEffect(() => {
    closeRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  useEffect(() => {
    if (copied === null) return;
    const id = window.setTimeout(() => setCopied(null), 2500);
    return () => window.clearTimeout(id);
  }, [copied]);

  if (!root) return null;
  const due = addDays(data.createdAt, e.leadTimeDays);
  const repriced = data.quotedTotal !== undefined && Math.abs(data.quotedTotal - q.quote) > 1;

  const th = 'border border-ink bg-paper-2 px-1.5 py-1 text-left text-[10px] font-bold uppercase tracking-wide';
  const td = 'border border-ink/60 px-1.5 py-1 align-top';

  return createPortal(
    <div className="jobcard-overlay fixed inset-0 z-50 overflow-y-auto bg-ink/60 p-2 sm:p-6" role="dialog" aria-modal="true" aria-label="Job card">
      <div className="jobcard-sheet mx-auto max-w-[820px] bg-white p-4 text-ink shadow-2xl sm:p-7">
        <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-3">
          <span className="label"><Bi k="act.jobcard" /></span>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-sm" onClick={async () => setCopied(await copyText(jobCardText(data)))}>
              {copied === true ? '✓ ' : '⧉ '}
              <Bi k={copied === true ? 'act.copied' : 'act.copy'} />
            </button>
            <button type="button" className="btn btn-sm btn-primary" onClick={() => window.print()}>
              ⎙ <Bi k="act.print" />
            </button>
            <button ref={closeRef} type="button" className="btn btn-sm btn-ink" onClick={onClose} aria-label={tx(lang, 'act.close')}>
              ✕ <Bi k="act.close" />
            </button>
          </div>
        </div>
        {copied === false && <p role="alert" className="no-print mb-2 text-[12px] text-danger">Copy blocked by the browser — use Print instead.</p>}

        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-ink pb-2">
          <div>
            <div className="text-[11px] font-bold tracking-widest text-cobalt">KALACRAFT // FABOS · NSS SRP</div>
            <h2 className="text-2xl font-extrabold leading-tight">JOB CARD <span className="num text-cobalt">{data.orderId ?? 'DRAFT'}</span></h2>
            <div className="text-[13px] font-semibold"><Loc text={t.name} /></div>
          </div>
          <dl className="num grid grid-cols-[auto_auto] gap-x-3 text-[11px]">
            <dt className="text-ink-soft">Date</dt><dd className="font-bold">{dateShort(data.createdAt)}</dd>
            <dt className="text-ink-soft">Ready by</dt><dd className="font-bold">{dateShort(due)}</dd>
            <dt className="text-ink-soft">Lead time</dt><dd className="font-bold">{e.leadTimeDays} d</dd>
            <dt className="text-ink-soft">Drawing</dt><dd className="font-bold">{drawingNumber(t, e)}</dd>
            {data.status && (<><dt className="text-ink-soft">Status</dt><dd className="font-bold">{data.status}</dd></>)}
          </dl>
        </div>

        {/* Customer & product */}
        <div className="mt-3 grid gap-3 text-[12px] sm:grid-cols-2">
          <table className="w-full self-start border-collapse"><tbody>
            <tr><th className={th} colSpan={2}><Bi k="cust.title" /></th></tr>
            <tr><td className={td}>Customer</td><td className={`${td} font-semibold`}>{data.customer || '—'}</td></tr>
            <tr><td className={td}>Phone</td><td className={`${td} num font-semibold`}>{data.phone || '—'}</td></tr>
            <tr><td className={td}>Notes</td><td className={td}>{data.notes || '—'}</td></tr>
            <tr><td className={td}>Cluster</td><td className={td}>{cluster.name.en}</td></tr>
          </tbody></table>
          <table className="w-full self-start border-collapse"><tbody>
            <tr><th className={th} colSpan={2}>Specification</th></tr>
            <tr><td className={td}>Material</td><td className={`${td} font-semibold`}>{data.gradeName}</td></tr>
            <tr><td className={td}>Quantity</td><td className={`${td} num font-semibold`}>{e.quantity} nos</td></tr>
            {t.params.map((p) => (
              <tr key={p.key}><td className={td}>{p.label.en}</td><td className={`${td} num`}>{paramText(p, e.params[p.key])}</td></tr>
            ))}
          </tbody></table>
        </div>

        {/* Drawing */}
        <div className="mt-3 border border-ink p-2">
          <div className="label mb-1">{main.title}</div>
          <ResponsiveDrawing view={main} maxHeight={330} />
          <p className="num text-[10px] text-ink-soft">{main.notes.join(' · ')}</p>
        </div>

        {/* Cut list */}
        <div className="mt-3">
          <h3 className="label mb-1"><Bi k="jc.cutlist" /></h3>
          <table className="w-full border-collapse text-[12px]">
            <thead><tr><th className={th}>Stock</th><th className={th}>Piece</th><th className={`${th} text-right`}>Length mm</th><th className={`${th} text-right`}>Qty</th><th className={`${th} w-8`}>✓</th></tr></thead>
            <tbody>
              {e.nesting.flatMap((n) =>
                summariseCutList(n.result.bars).map((c, i) => (
                  <tr key={`${n.group.id}-${i}`}>
                    <td className={td}>{i === 0 ? `${n.group.label} · ${n.result.barCount} bar(s) @ ${Math.round(n.params.stockLengthMm)}` : ''}</td>
                    <td className={td}>{c.label}</td>
                    <td className={`${td} num text-right`}>{num(c.lengthMm, 0)}</td>
                    <td className={`${td} num text-right font-bold`}>{c.qty}</td>
                    <td className={td}></td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
          <p className="num mt-1 text-[10px] text-ink-soft">
            Stock yield {num(e.stockYield * 100, 1)}% · scrap loss {rupees(e.scrapLoss)} · reusable off-cuts to be tagged and stored.
          </p>
        </div>

        {/* BOM & operations */}
        <div className="mt-3 grid gap-3 text-[12px] sm:grid-cols-2">
          <table className="w-full self-start border-collapse">
            <thead><tr><th className={th} colSpan={3}><Bi k="jc.bom" /></th></tr></thead>
            <tbody>
              {q.materialLines.map((m) => (
                <tr key={m.id}><td className={td}>{m.label}</td><td className={`${td} num text-right`}>{num(m.qGross, 2)} {m.unit}</td><td className={`${td} num text-right`}>{rupees(m.amount)}</td></tr>
              ))}
              {q.consumableLines.map((c) => (
                <tr key={c.id}><td className={td}><Loc text={c.label} /></td><td className={`${td} num text-right`}>{num(c.qty, c.qty < 10 ? 1 : 0)}</td><td className={`${td} num text-right`}>{rupees(c.amount)}</td></tr>
              ))}
            </tbody>
          </table>
          <table className="w-full self-start border-collapse">
            <thead><tr><th className={th} colSpan={3}><Bi k="jc.ops" /> · {num(q.labourHours, 1)} h</th></tr></thead>
            <tbody>
              {q.labourLines.map((l) => (
                <tr key={l.id}><td className={`${td} w-6`}>☐</td><td className={td}><Loc text={l.label} /></td><td className={`${td} num text-right`}>{num(l.hours, 1)} h</td></tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Quote */}
        <div className="mt-3 flex flex-wrap items-end justify-between gap-3 border-2 border-ink p-3">
          <div className="text-[12px]">
            <div className="label">Quote (ex-GST)</div>
            {e.quantity > 1 && <div className="num text-ink-soft">{rupees2(q.unitQuote)} × {e.quantity}</div>}
            {repriced && <div className="num mt-1 text-[11px] text-warn">Saved quote {rupees(data.quotedTotal!)} — rate card has changed since.</div>}
          </div>
          <div className="num text-3xl font-extrabold">{rupees(q.quote)}</div>
        </div>

        <div className="mt-6 grid grid-cols-3 gap-6 text-[11px]">
          {(['jc.advance', 'jc.sign', 'jc.signShop'] as const).map((k) => (
            <div key={k} className="border-t border-ink pt-1"><Bi k={k} /></div>
          ))}
        </div>
        <p className="mt-4 text-[10px] text-ink-soft">
          <Bi k="foot.disclaimer" />
        </p>
      </div>
    </div>,
    root,
  );
}
