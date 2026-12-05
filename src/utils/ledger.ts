import { CLUSTER_BY_ID, TEMPLATE_BY_ID } from '../data/presets';
import { ORDER_STATUSES, type Estimate, type JobOrder, type LedgerState, type OrderInputs, type OrderStatus, type RateCard } from '../types/workshop';
import { estimateByIds } from './estimationEngine';
import { addDays } from './format';

export function nextStatus(s: OrderStatus): OrderStatus | null {
  const i = ORDER_STATUSES.indexOf(s);
  return i >= 0 && i < ORDER_STATUSES.length - 1 ? ORDER_STATUSES[i + 1] : null;
}

export function prevStatus(s: OrderStatus): OrderStatus | null {
  const i = ORDER_STATUSES.indexOf(s);
  return i > 0 ? ORDER_STATUSES[i - 1] : null;
}

export const orderId = (seq: number) => `KC-${String(seq).padStart(4, '0')}`;

export function createOrder(args: {
  seq: number;
  inputs: OrderInputs;
  estimate: Estimate;
  customer: string;
  phone: string;
  notes: string;
  status?: OrderStatus;
  now?: string;
}): JobOrder {
  const now = args.now ?? new Date().toISOString();
  const status = args.status ?? 'Inquiry Received';
  const t = TEMPLATE_BY_ID[args.inputs.templateId];
  return {
    id: orderId(args.seq),
    customer: args.customer.trim(),
    phone: args.phone.trim(),
    notes: args.notes.trim(),
    status,
    createdAt: now,
    updatedAt: now,
    history: [{ status, at: now }],
    inputs: args.inputs,
    templateName: t.name,
    quotedTotal: args.estimate.quote.quote,
    quotedMargin: args.estimate.quote.realisedMargin,
    leadTimeDays: args.estimate.leadTimeDays,
    dueAt: addDays(now, args.estimate.leadTimeDays),
  };
}

export function moveOrder(o: JobOrder, status: OrderStatus, now = new Date().toISOString()): JobOrder {
  if (status === o.status) return o;
  return { ...o, status, updatedAt: now, history: [...o.history, { status, at: now }] };
}

export function isOverdue(o: JobOrder, now = Date.now()): boolean {
  return o.status !== 'Ready for Pickup' && new Date(o.dueAt).getTime() < now;
}

/** A small, honest set of sample jobs priced by the real engine with the current rate card. */
export function sampleLedger(rateCard: RateCard, startSeq: number, nowMs = Date.now()): LedgerState {
  const day = 86_400_000;
  const specs: {
    cluster: string;
    template: string;
    qty: number;
    margin: number;
    customer: string;
    phone: string;
    notes: string;
    status: OrderStatus;
    ageDays: number;
    params?: Record<string, number>;
  }[] = [
    { cluster: 'cl-renigunta-ms', template: 'ms-swing-gate', qty: 1, margin: 0.2, customer: 'Sample — Residential gate', phone: '', notes: 'Sample order for demo', status: 'In Progress', ageDays: 3 },
    { cluster: 'cl-renigunta-ms', template: 'ms-window-grill', qty: 6, margin: 0.18, customer: 'Sample — Apartment block', phone: '', notes: 'Sample order for demo', status: 'Quote Confirmed', ageDays: 2 },
    { cluster: 'cl-chandragiri-teak', template: 'teak-door-frame', qty: 3, margin: 0.22, customer: 'Sample — House builder', phone: '', notes: 'Sample order for demo', status: 'Inquiry Received', ageDays: 1 },
    { cluster: 'cl-venkatagiri', template: 'venkatagiri-saree', qty: 4, margin: 0.2, customer: 'Sample — Weavers\' society', phone: '', notes: 'Sample order for demo', status: 'Ready for Pickup', ageDays: 14 },
    { cluster: 'cl-srikalahasti', template: 'kalamkari-dupatta', qty: 10, margin: 0.2, customer: 'Sample — Craft emporium', phone: '', notes: 'Sample order for demo', status: 'In Progress', ageDays: 6 },
  ];

  const orders: JobOrder[] = [];
  let seq = startSeq;
  for (const s of specs) {
    const t = TEMPLATE_BY_ID[s.template];
    const c = CLUSTER_BY_ID[s.cluster];
    if (!t || !c) continue;
    const est = estimateByIds({ clusterId: c.id, templateId: t.id, rateCard, params: s.params ?? {}, gradeId: t.defaultGradeId, quantity: s.qty, marginPct: s.margin });
    if (!est) continue;
    const created = new Date(nowMs - s.ageDays * day).toISOString();
    let order = createOrder({
      seq: seq++,
      inputs: { clusterId: c.id, templateId: t.id, gradeId: est.gradeId, quantity: est.quantity, marginPct: s.margin, params: est.params },
      estimate: est,
      customer: s.customer,
      phone: s.phone,
      notes: s.notes,
      status: 'Inquiry Received',
      now: created,
    });
    const upto = ORDER_STATUSES.indexOf(s.status);
    for (let i = 1; i <= upto; i++) {
      order = moveOrder(order, ORDER_STATUSES[i], new Date(nowMs - (s.ageDays - i * 0.5) * day).toISOString());
    }
    orders.push(order);
  }
  return { nextSeq: seq, orders };
}
