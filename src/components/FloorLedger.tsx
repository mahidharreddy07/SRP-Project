import { useMemo, useState } from 'react';
import { Bi, Loc, tx, useLang, type TKey } from '../data/i18n';
import { CLUSTER_BY_ID } from '../data/presets';
import { ORDER_STATUSES, type JobOrder, type LedgerState, type OrderStatus } from '../types/workshop';
import { downloadText, ledgerCsv } from '../utils/csv';
import { dateShort, pct, rupees } from '../utils/format';
import { isOverdue, moveOrder, nextStatus, prevStatus, sampleLedger } from '../utils/ledger';
import type { RateCard } from '../types/workshop';

interface Props {
  ledger: LedgerState;
  setLedger: (updater: (l: LedgerState) => LedgerState) => void;
  rateCard: RateCard;
  onOpenJobCard: (o: JobOrder) => void;
}

const STATUS_STYLE: Record<OrderStatus, string> = {
  'Inquiry Received': 'bg-paper-3 text-ink border-ink-faint',
  'Quote Confirmed': 'bg-cobalt-tint text-cobalt-dark border-cobalt',
  'In Progress': 'bg-amber-100 text-warn border-warn',
  'Ready for Pickup': 'bg-emerald-100 text-good border-good',
};

function Kpi({ k, value, sub, tone }: { k: TKey; value: string; sub?: string; tone?: string }) {
  return (
    <div className="bg-paper p-2.5">
      <div className="text-[10px] font-semibold uppercase tracking-wide text-ink-faint"><Bi k={k} /></div>
      <div className={`num text-xl font-bold leading-tight ${tone ?? ''}`}>{value}</div>
      {sub && <div className="num text-[10.5px] text-ink-faint">{sub}</div>}
    </div>
  );
}

export function FloorLedger({ ledger, setLedger, rateCard, onOpenJobCard }: Props) {
  const lang = useLang();
  const [filter, setFilter] = useState<OrderStatus | 'all'>('all');
  const orders = ledger.orders;

  const stats = useMemo(() => {
    const open = orders.filter((o) => o.status !== 'Ready for Pickup');
    const confirmed = orders.filter((o) => o.status === 'Quote Confirmed' || o.status === 'In Progress');
    const counts: Record<string, number> = { all: orders.length };
    for (const s of ORDER_STATUSES) counts[s] = orders.filter((o) => o.status === s).length;
    const wm = orders.reduce((s, o) => s + o.quotedMargin * o.quotedTotal, 0);
    const tot = orders.reduce((s, o) => s + o.quotedTotal, 0);
    return {
      counts,
      openValue: open.reduce((s, o) => s + o.quotedTotal, 0),
      confirmedValue: confirmed.reduce((s, o) => s + o.quotedTotal, 0),
      overdue: orders.filter((o) => isOverdue(o)).length,
      avgMargin: tot > 0 ? wm / tot : 0,
    };
  }, [orders]);

  const visible = useMemo(
    () =>
      orders
        .filter((o) => filter === 'all' || o.status === filter)
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()),
    [orders, filter],
  );

  const update = (id: string, status: OrderStatus) =>
    setLedger((l) => ({ ...l, orders: l.orders.map((o) => (o.id === id ? moveOrder(o, status) : o)) }));
  const remove = (id: string) => {
    if (window.confirm(tx(lang, 'ledger.confirmDelete'))) setLedger((l) => ({ ...l, orders: l.orders.filter((o) => o.id !== id) }));
  };
  const clearAll = () => {
    if (window.confirm(tx(lang, 'ledger.confirmClear'))) setLedger((l) => ({ ...l, orders: [] }));
  };
  const loadSample = () =>
    setLedger((l) => {
      const s = sampleLedger(rateCard, l.nextSeq);
      return { nextSeq: s.nextSeq, orders: [...l.orders, ...s.orders] };
    });

  return (
    <div className="space-y-3">
      <section className="panel overflow-hidden" aria-label="Ledger summary">
        <div className="panel-head">
          <h2 className="text-[13px] font-bold"><Bi k="ledger.title" /></h2>
          <div className="flex gap-2">
            <button type="button" className="btn btn-sm" disabled={orders.length === 0} onClick={() => downloadText(`floor-ledger-${new Date().toISOString().slice(0, 10)}.csv`, ledgerCsv(orders))}>
              ⤓ <Bi k="ledger.export" />
            </button>
            <button type="button" className="btn btn-sm" disabled={orders.length === 0} onClick={clearAll}><Bi k="ledger.clear" /></button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-px bg-rule sm:grid-cols-3 lg:grid-cols-6">
          <Kpi k="ledger.kpi.total" value={String(orders.length)} />
          <Kpi k="ledger.kpi.open" value={rupees(stats.openValue)} tone="text-cobalt" />
          <Kpi k="ledger.kpi.confirmed" value={rupees(stats.confirmedValue)} />
          <Kpi k="ledger.kpi.ready" value={String(stats.counts['Ready for Pickup'])} tone="text-good" />
          <Kpi k="ledger.kpi.overdue" value={String(stats.overdue)} tone={stats.overdue > 0 ? 'text-danger' : ''} />
          <Kpi k="ledger.kpi.margin" value={orders.length ? pct(stats.avgMargin) : '—'} />
        </div>
      </section>

      <div role="group" aria-label="Filter by status" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {(['all', ...ORDER_STATUSES] as const).map((s) => (
          <button key={s} type="button" className="chip" aria-pressed={filter === s} onClick={() => setFilter(s)}>
            {s === 'all' ? <Bi k="ledger.all" /> : <Bi k={`status.${s}` as TKey} />}
            <span className="num rounded-full bg-black/10 px-1.5 text-[10px]">{stats.counts[s]}</span>
          </button>
        ))}
      </div>

      {orders.length === 0 ? (
        <div className="panel p-6 text-center">
          <p className="mx-auto max-w-md text-[13px] text-ink-soft"><Bi k="ledger.empty" /></p>
          <button type="button" className="btn btn-primary mx-auto mt-3" onClick={loadSample}><Bi k="ledger.sample" /></button>
        </div>
      ) : visible.length === 0 ? (
        <div className="panel p-5 text-center text-[13px] text-ink-soft"><Bi k="ledger.emptyFilter" /></div>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((o) => {
            const next = nextStatus(o.status);
            const prev = prevStatus(o.status);
            const overdue = isOverdue(o);
            const cluster = CLUSTER_BY_ID[o.inputs.clusterId];
            const stepIdx = ORDER_STATUSES.indexOf(o.status);
            return (
              <li key={o.id} className="panel flex flex-col overflow-hidden">
                <div className="flex items-start justify-between gap-2 border-b border-rule px-3 py-2">
                  <div className="min-w-0">
                    <div className="num text-[11px] font-bold text-cobalt">{o.id}</div>
                    <div className="truncate text-[14px] font-bold">{o.customer || 'Walk-in customer'}</div>
                    <div className="truncate text-[12px] text-ink-soft"><Loc text={o.templateName} /> × <span className="num">{o.inputs.quantity}</span></div>
                  </div>
                  <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10.5px] font-bold ${STATUS_STYLE[o.status]}`}><Bi k={`status.${o.status}` as TKey} /></span>
                </div>

                <div className="flex gap-1 px-3 pt-2" aria-hidden>
                  {ORDER_STATUSES.map((s, i) => (
                    <i key={s} className={`h-1.5 flex-1 rounded-full ${i <= stepIdx ? 'bg-cobalt' : 'bg-paper-3'}`} />
                  ))}
                </div>

                <dl className="grid grid-cols-2 gap-x-3 gap-y-1 px-3 py-2 text-[12px]">
                  <dt className="text-ink-faint">Quote</dt><dd className="num text-right font-bold">{rupees(o.quotedTotal)}</dd>
                  <dt className="text-ink-faint">Margin</dt><dd className="num text-right">{pct(o.quotedMargin)}</dd>
                  <dt className="text-ink-faint"><Bi k="ledger.due" /></dt>
                  <dd className={`num text-right ${overdue ? 'font-bold text-danger' : ''}`}>{dateShort(o.dueAt)}{overdue ? ' ⚠' : ''}</dd>
                  <dt className="text-ink-faint">Cluster</dt><dd className="truncate text-right">{cluster?.name.en}</dd>
                  {o.phone && (<><dt className="text-ink-faint">Phone</dt><dd className="num text-right"><a className="text-cobalt underline" href={`tel:${o.phone}`}>{o.phone}</a></dd></>)}
                </dl>
                {o.notes && <p className="px-3 pb-2 text-[12px] italic text-ink-soft">“{o.notes}”</p>}

                <div className="mt-auto flex flex-wrap gap-2 border-t border-rule bg-paper-2/60 p-2">
                  {next ? (
                    <button type="button" className="btn btn-sm btn-primary flex-1" onClick={() => update(o.id, next)}>
                      <Bi k="ledger.advance" /> → <Bi k={`status.${next}` as TKey} />
                    </button>
                  ) : (
                    <span className="flex flex-1 items-center justify-center text-[12px] font-semibold text-good">✓ <Bi k="status.Ready for Pickup" /></span>
                  )}
                  <button type="button" className="btn btn-sm" onClick={() => onOpenJobCard(o)} aria-label={`${tx(lang, 'ledger.card')} ${o.id}`}>⎙</button>
                  <button type="button" className="btn btn-sm" disabled={!prev} onClick={() => prev && update(o.id, prev)} aria-label={`${tx(lang, 'ledger.back')} ${o.id}`} title={tx(lang, 'ledger.back')}>↶</button>
                  <button type="button" className="btn btn-sm !border-danger !text-danger" onClick={() => remove(o.id)} aria-label={`${tx(lang, 'ledger.delete')} ${o.id}`} title={tx(lang, 'ledger.delete')}>🗑</button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {orders.length > 0 && !orders.some((o) => o.notes === 'Sample order for demo') && (
        <div className="text-center">
          <button type="button" className="btn btn-sm" onClick={loadSample}><Bi k="ledger.sample" /></button>
        </div>
      )}
    </div>
  );
}
