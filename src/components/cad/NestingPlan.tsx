import { useState } from 'react';
import { Bi } from '../../data/i18n';
import type { BarSegment, Estimate, GroupNest, StockBar } from '../../types/workshop';
import { num, pct, rupees } from '../../utils/format';
import { summariseCutList } from '../../utils/nestingOptimizer';

const PALETTE = ['#1d4ed8', '#0f766e', '#6d28d9', '#b45309', '#be185d', '#0369a1', '#4d7c0f', '#9a3412'];
const MAX_BARS_COLLAPSED = 10;

function segStyle(seg: BarSegment, colorOf: (id: string) => string): React.CSSProperties {
  switch (seg.type) {
    case 'piece':
      return { background: colorOf(seg.pieceId ?? ''), color: '#fff' };
    case 'kerf':
      return { background: '#b91c1c', minWidth: 2 };
    case 'trim':
      return { background: 'repeating-linear-gradient(45deg,#9aa0a6,#9aa0a6 2px,#d9dadb 2px,#d9dadb 4px)', minWidth: 1 };
    case 'reusable':
      return { background: 'repeating-linear-gradient(45deg,#d1fae5,#d1fae5 3px,#a7f3d0 3px,#a7f3d0 6px)', border: '1.5px dashed #0f766e', color: '#065f46' };
    case 'scrap':
      return { background: 'repeating-linear-gradient(45deg,#fecaca,#fecaca 3px,#fca5a5 3px,#fca5a5 6px)', border: '1.5px dashed #b91c1c', color: '#7f1d1d' };
  }
}

function BarRow({ bar, maxLen, colorOf }: { bar: StockBar; maxLen: number; colorOf: (id: string) => string }) {
  const widthPct = (bar.stockLengthMm / maxLen) * 100;
  const desc = `Bar ${bar.index}: ${bar.pieces.length} pieces, ${Math.round(bar.utilizedMm)} mm used, off-cut ${Math.round(bar.offcutMm)} mm (${bar.offcutClass})`;
  return (
    <div className="flex items-center gap-2" role="img" aria-label={desc}>
      <span className="num w-6 shrink-0 text-right text-[10px] font-semibold text-ink-soft">{bar.index}</span>
      <div className="relative h-7 min-w-0" style={{ width: `${widthPct}%` }}>
        <div className="flex h-full w-full overflow-hidden rounded-[2px] border border-ink bg-white">
          {bar.segments.map((seg, i) => (
            <div
              key={i}
              className="num flex h-full items-center justify-center overflow-hidden whitespace-nowrap text-[10px] font-semibold"
              style={{ width: `${(seg.lengthMm / bar.stockLengthMm) * 100}%`, ...segStyle(seg, colorOf) }}
              title={`${seg.type}${seg.label ? ' · ' + seg.label : ''} · ${Math.round(seg.lengthMm)} mm`}
            >
              {seg.type === 'piece' || seg.type === 'reusable' || seg.type === 'scrap'
                ? Math.round(seg.lengthMm)
                : ''}
            </div>
          ))}
        </div>
      </div>
      <span className="num hidden shrink-0 text-[10px] text-ink-faint sm:inline">{Math.round(bar.stockLengthMm)}</span>
    </div>
  );
}

function GroupBlock({ g }: { g: GroupNest }) {
  const [expanded, setExpanded] = useState(false);
  const r = g.result;
  const ids = [...new Set(r.bars.flatMap((b) => b.pieces.map((p) => p.pieceId)))];
  const colorOf = (id: string) => PALETTE[Math.max(0, ids.indexOf(id)) % PALETTE.length];
  const maxLen = Math.max(1, ...r.bars.map((b) => b.stockLengthMm));
  const shown = expanded ? r.bars : r.bars.slice(0, MAX_BARS_COLLAPSED);
  const cut = summariseCutList(r.bars);
  const unit = g.group.unit;

  return (
    <section className="panel" aria-label={g.group.label}>
      <div className="panel-head flex-wrap">
        <div className="min-w-0">
          <h3 className="truncate text-[13px] font-bold">{g.group.label}</h3>
          <p className="num truncate text-[11px] text-ink-soft">
            {g.group.spec} · {num(g.group.unitPerMetre, 3)} {unit}/m
          </p>
        </div>
        <div className="text-right">
          <div className="num text-lg font-bold text-cobalt">{pct(r.effectiveYield)}</div>
          <div className="text-[10px] text-ink-faint">
            <Bi k="nest.yield" />
          </div>
        </div>
      </div>

      <div className="space-y-1 p-3">
        {shown.map((b) => (
          <BarRow key={b.index} bar={b} maxLen={maxLen} colorOf={colorOf} />
        ))}
        {r.bars.length > MAX_BARS_COLLAPSED && (
          <button type="button" className="btn btn-sm mt-1" onClick={() => setExpanded((x) => !x)}>
            {expanded ? 'Show fewer bars' : `Show all ${r.bars.length} bars`}
          </button>
        )}
        {r.oversized.length > 0 && (
          <p role="alert" className="mt-2 rounded border border-danger bg-red-50 p-2 text-[12px] text-danger">
            {r.oversized.length} piece(s) are longer than the stock length and could not be nested (e.g. {r.oversized[0].label}, {Math.round(r.oversized[0].lengthMm)} mm).
          </p>
        )}
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-rule px-3 py-2 text-[11px]">
        {ids.map((id) => {
          const label = r.bars.flatMap((b) => b.pieces).find((p) => p.pieceId === id)?.label ?? id;
          return (
            <span key={id} className="inline-flex items-center gap-1.5">
              <i className="inline-block h-2.5 w-2.5 rounded-[2px]" style={{ background: colorOf(id) }} />
              {label}
            </span>
          );
        })}
        <span className="inline-flex items-center gap-1.5"><i className="inline-block h-2.5 w-0.5 bg-danger" /><Bi k="nest.legend.kerf" /></span>
        <span className="inline-flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 border border-good bg-emerald-100" /><Bi k="nest.legend.reuse" /></span>
        <span className="inline-flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 border border-danger bg-red-200" /><Bi k="nest.legend.scrap" /></span>
        <span className="inline-flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 bg-gray-300" /><Bi k="nest.legend.trim" /></span>
      </div>

      <dl className="grid grid-cols-2 gap-px border-t border-rule bg-rule text-[12px] sm:grid-cols-4">
        {[
          ['nest.stock', `${r.barCount} / ${r.lowerBoundBars} min`],
          ['nest.rawYield', pct(r.rawYield)],
          ['nest.kerf', `${num(r.kerfMm, 0)} mm`],
          ['nest.trim', `${num(r.trimMm, 0)} mm`],
          ['nest.reusable', `${r.reusableCount} · ${num(r.reusableMm, 0)} mm`],
          ['nest.scrapOff', `${num(r.scrapMm, 0)} mm`],
          ['nest.offcutCredit', rupees(g.reusableValue)],
          ['nest.scrapValue', rupees(g.scrapValue)],
        ].map(([k, v]) => (
          <div key={k} className="bg-paper p-2">
            <dt className="text-[10px] font-semibold uppercase tracking-wide text-ink-faint">
              <Bi k={k as never} />
            </dt>
            <dd className="num font-semibold">{v}</dd>
          </div>
        ))}
      </dl>

      <details className="border-t border-rule px-3 py-2">
        <summary className="label cursor-pointer select-none"><Bi k="nest.cutlist" /> ({cut.length})</summary>
        <table className="mt-2 w-full text-[12px]">
          <tbody>
            {cut.map((c, i) => (
              <tr key={i} className="border-t border-rule/60">
                <td className="py-1 pr-2">{c.label}</td>
                <td className="num py-1 text-right">{num(c.lengthMm, 0)} mm</td>
                <td className="num w-14 py-1 text-right font-semibold">× {c.qty}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}

export function NestingPlan({ estimate: e }: { estimate: Estimate }) {
  const m = e.quote.manual;
  const saving = m.nestingSavings;
  return (
    <div className="space-y-3">
      {e.nesting.map((g) => (
        <GroupBlock key={g.group.id} g={g} />
      ))}

      <section className="panel border-cobalt" aria-label="Savings versus manual thumb-rule">
        <div className="panel-head !bg-cobalt-tint">
          <h3 className="text-[13px] font-bold">
            <Bi k="nest.savings" />
            <span className="num ml-2 text-[11px] font-semibold text-cobalt">(+{(m.thumbRulePct * 100).toFixed(0)}%)</span>
          </h3>
        </div>
        <div className="grid grid-cols-2 gap-px bg-rule sm:grid-cols-4">
          <Stat k="nest.manualStock" v={rupees(m.materialCost)} />
          <Stat k="nest.allowance" v={rupees(e.quote.materialCost)} />
          <Stat k="nest.actual" v={rupees(e.nestedMaterialCost)} />
          <div className="bg-paper p-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-ink-faint">
              {saving >= 0 ? 'Saved' : 'Extra'}
            </div>
            <div className={`num text-lg font-bold ${saving >= 0 ? 'text-good' : 'text-danger'}`}>{rupees(Math.abs(saving))}</div>
          </div>
        </div>
        <p className="px-3 py-2 text-[11px] text-ink-soft">
          Thumb-rule = net material × {(1 + m.thumbRulePct).toFixed(2)}. "Nested actual use" counts every kerf, end-trim and scrap off-cut; reusable off-cuts
          (≥ min length) stay in your inventory and are not charged to the job.
        </p>
      </section>
    </div>
  );
}

function Stat({ k, v }: { k: 'nest.manualStock' | 'nest.allowance' | 'nest.actual'; v: string }) {
  return (
    <div className="bg-paper p-2.5">
      <div className="text-[10px] font-semibold uppercase tracking-wide text-ink-faint">
        <Bi k={k} />
      </div>
      <div className="num text-lg font-bold">{v}</div>
    </div>
  );
}
