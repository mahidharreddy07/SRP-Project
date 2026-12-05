import { Bi, Loc } from '../data/i18n';
import type { Estimate } from '../types/workshop';
import { num, pct, rupees, rupees2 } from '../utils/format';

function Row({ label, detail, amount, strong, tone }: { label: React.ReactNode; detail?: React.ReactNode; amount: React.ReactNode; strong?: boolean; tone?: 'good' | 'warn' | 'cobalt' }) {
  const color = tone === 'good' ? 'text-good' : tone === 'warn' ? 'text-warn' : tone === 'cobalt' ? 'text-cobalt' : '';
  return (
    <div className={`flex items-start justify-between gap-3 border-t border-rule/70 px-3 py-1.5 ${strong ? 'bg-paper-2 font-bold' : ''}`}>
      <div className="min-w-0">
        <div className="text-[13px] leading-snug">{label}</div>
        {detail && <div className="num text-[11px] leading-snug text-ink-soft">{detail}</div>}
      </div>
      <div className={`num shrink-0 text-right text-[13px] ${strong ? 'font-bold' : 'font-semibold'} ${color}`}>{amount}</div>
    </div>
  );
}

export function CostBreakdown({ estimate: e }: { estimate: Estimate }) {
  const q = e.quote;
  const m = q.manual;
  const delta = m.quoteDelta;
  const belowFloor = q.realisedMargin < q.marginFloorPct - 1e-9;

  return (
    <section className="panel overflow-hidden" aria-label="Itemised cost">
      <div className="panel-head">
        <h3 className="text-[13px] font-bold"><Bi k="cost.title" /></h3>
        <span className="num text-[11px] text-ink-soft">
          <Bi k="cost.wastage" /> {pct(q.wastageTotal)} · ×{e.quantity}
        </span>
      </div>

      <div className="label px-3 pb-1 pt-2"><Bi k="cost.material" /> — Q<sub>gross</sub> × P</div>
      {q.materialLines.map((l) => (
        <Row
          key={l.id}
          label={l.label}
          detail={
            <>
              {num(l.qNet, 2)} → {num(l.qGross, 2)} {l.unit} × {rupees(l.rate)}/{l.unit}
            </>
          }
          amount={rupees(l.amount)}
        />
      ))}
      <Row label={<Bi k="cost.material" />} amount={rupees(q.materialCost)} strong />

      <div className="label px-3 pb-1 pt-2"><Bi k="cost.consumables" /></div>
      {q.consumableLines.map((l) => (
        <Row
          key={l.id}
          label={<Loc text={l.label} />}
          detail={
            <>
              {num(l.qty, l.qty < 10 ? 2 : 0)} {l.basisLabel} × {rupees2(l.rate)}
            </>
          }
          amount={rupees(l.amount)}
        />
      ))}
      <Row label={<Bi k="cost.consumables" />} amount={rupees(q.consumableCost)} strong />

      <div className="label px-3 pb-1 pt-2"><Bi k="cost.labour" /> — T × R</div>
      <details className="group">
        <summary className="flex cursor-pointer list-none items-start justify-between gap-3 border-t border-rule/70 px-3 py-1.5">
          <div>
            <div className="text-[13px]"><Bi k="cost.labour" /> <span className="text-[11px] text-ink-faint group-open:hidden">▸ details</span></div>
            <div className="num text-[11px] text-ink-soft">
              {num(q.labourHours, 1)} <Bi k="cost.hours" /> × {rupees(q.labourRate)}/hr
            </div>
          </div>
          <div className="num text-[13px] font-semibold">{rupees(q.labourCost)}</div>
        </summary>
        <ul className="bg-white/60 px-3 pb-2">
          {q.labourLines.map((l) => (
            <li key={l.id} className="flex justify-between gap-2 border-t border-dashed border-rule py-1 text-[12px]">
              <span><Loc text={l.label} /></span>
              <span className="num text-ink-soft">{num(l.hours, 2)} h</span>
            </li>
          ))}
        </ul>
      </details>

      <Row label={<Bi k="cost.direct" />} amount={rupees(q.directCost)} strong />
      <Row label={<Bi k="cost.overhead" />} detail={`${pct(q.overheadPct, 0)} of direct`} amount={rupees(q.overhead)} />
      <Row label={<Bi k="cost.breakeven" />} amount={rupees(q.breakEven)} strong />
      <Row
        label={<Bi k="cost.floor" />}
        detail={`${pct(q.marginFloorPct, 0)} margin · max discount ${pct(q.maxDiscountPct)}`}
        amount={rupees(q.floorPrice)}
        tone="warn"
      />

      <div className="flex items-end justify-between gap-3 border-t-2 border-ink bg-cobalt-tint px-3 py-2.5">
        <div>
          <div className="label !text-cobalt-dark"><Bi k="cost.quote" /></div>
          <div className="num text-[11px] text-ink-soft">
            {pct(q.marginPct, 0)} target → <Bi k="cost.margin" /> {pct(q.realisedMargin)} · <Bi k="cost.profit" /> {rupees(q.profit)}
          </div>
          {e.quantity > 1 && (
            <div className="num text-[11px] text-ink-soft"><Bi k="cost.perUnit" />: {rupees(q.unitQuote)}</div>
          )}
        </div>
        <div className="num text-3xl font-extrabold leading-none text-cobalt-dark">{rupees(q.quote)}</div>
      </div>
      {belowFloor && (
        <p role="alert" className="border-t border-warn bg-amber-50 px-3 py-1.5 text-[12px] font-medium text-warn">
          Margin is below your floor — raise the target margin or the quote.
        </p>
      )}

      <div className="border-t border-rule bg-white/50 px-3 py-2">
        <div className="label"><Bi k="cost.manual" /></div>
        <div className="mt-1 flex items-baseline justify-between gap-3">
          <span className="text-[12px] text-ink-soft"><Bi k="cost.manualQuote" /></span>
          <span className="num text-[13px] font-semibold">{rupees(m.quote)}</span>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-[12px] font-semibold">
            {Math.abs(delta) < 5 ? <Bi k="cost.same" /> : delta > 0 ? <Bi k="cost.cheaper" /> : <Bi k="cost.dearer" />}
          </span>
          <span className={`num text-[14px] font-bold ${delta > 5 ? 'text-good' : delta < -5 ? 'text-danger' : ''}`}>
            {Math.abs(delta) < 5 ? '—' : rupees(Math.abs(delta))}
          </span>
        </div>
      </div>
    </section>
  );
}
