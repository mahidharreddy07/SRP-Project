import { useMemo, useState, type ReactNode } from 'react';
import { Bi, Loc, tx, useLang } from '../data/i18n';
import {
  CLUSTERS,
  CONSUMABLES,
  DOMAIN_META,
  FAIR_WAGE_FLOOR_PER_HR,
  MATERIALS,
  STOCK_CLASS_META,
  WASTAGE_FACTORS,
  defaultRateCard,
} from '../data/presets';
import type { DomainId, RateCard, StockClassId, StockConfig } from '../types/workshop';
import { pct } from '../utils/format';
import { NumField } from './NumField';

type Section = DomainId | 'global';

interface Props {
  rateCard: RateCard;
  setRateCard: (updater: (rc: RateCard) => RateCard) => void;
}

const MAX_MONEY = 10_000_000;

function Row({ name, sub, changed, children }: { name: ReactNode; sub?: ReactNode; changed?: boolean; children: ReactNode }) {
  const lang = useLang();
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_132px] items-start gap-3 border-t border-rule/70 px-3 py-2 first:border-t-0">
      <div className="min-w-0">
        <div className="flex items-center gap-1.5 text-[13px] font-medium leading-snug">
          {changed && <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-cobalt" title={tx(lang, 'rate.modified')} aria-label={tx(lang, 'rate.modified')} />}
          <span className="min-w-0">{name}</span>
        </div>
        {sub && <div className="num text-[11px] leading-snug text-ink-faint">{sub}</div>}
      </div>
      <div>{children}</div>
    </div>
  );
}

function Block({ title, children, note }: { title: ReactNode; children: ReactNode; note?: ReactNode }) {
  return (
    <section className="panel overflow-hidden">
      <div className="panel-head">
        <h3 className="text-[13px] font-bold">{title}</h3>
        {note && <span className="num text-[11px] text-ink-soft">{note}</span>}
      </div>
      {children}
    </section>
  );
}

export function ArtisanRateCardModalOrTab({ rateCard: rc, setRateCard }: Props) {
  const lang = useLang();
  const [section, setSection] = useState<Section>('steel');
  const DEF = useMemo(() => defaultRateCard(), []);

  const setMat = (id: string, v: number) => setRateCard((r) => ({ ...r, materialRates: { ...r.materialRates, [id]: v } }));
  const setCons = (id: string, v: number) => setRateCard((r) => ({ ...r, consumableRates: { ...r.consumableRates, [id]: v } }));
  const setLab = (id: string, v: number) => setRateCard((r) => ({ ...r, labourRates: { ...r.labourRates, [id]: v } }));
  const setWaste = (d: DomainId, id: string, v: number) =>
    setRateCard((r) => ({ ...r, wastage: { ...r.wastage, [d]: { ...r.wastage[d], [id]: v } } }));
  const setOh = (d: DomainId, v: number) => setRateCard((r) => ({ ...r, overheadPct: { ...r.overheadPct, [d]: v } }));
  const setStock = (k: StockClassId, patch: Partial<StockConfig>) =>
    setRateCard((r) => {
      const next = { ...r.stock[k], ...patch };
      next.endTrimMm = Math.min(next.endTrimMm, next.lengthMm - 1);
      return { ...r, stock: { ...r.stock, [k]: next } };
    });

  const reset = () => {
    if (window.confirm(tx(lang, 'rate.resetConfirm'))) setRateCard(() => defaultRateCard());
  };

  const percent = { toDisplay: (v: number) => v * 100, fromDisplay: (v: number) => v / 100 };

  const renderDomain = (d: DomainId) => {
    const wTotal = Object.values(rc.wastage[d]).reduce((s, v) => s + v, 0);
    return (
      <div className="space-y-3">
        <Block title={<Bi k="rate.materials" />}>
          {MATERIALS.filter((m) => m.domain === d).map((m) => (
            <Row key={m.id} name={<Loc text={m.name} />} sub={`${m.spec} · default ₹${m.defaultRate}/${m.unit}`} changed={rc.materialRates[m.id] !== DEF.materialRates[m.id]}>
              <NumField compact ariaLabel={m.name.en} value={rc.materialRates[m.id]} onChange={(v) => setMat(m.id, v)} min={0} max={MAX_MONEY} unit={`₹/${m.unit}`} decimals={m.unit === 'kg' ? 2 : 0} className="[&_input]:pr-14" />
            </Row>
          ))}
        </Block>

        <Block title={<Bi k="rate.wastage" />} note={<>{<Bi k="rate.totalW" />} = <b className={wTotal > 0.5 ? 'text-danger' : ''}>{pct(wTotal)}</b></>}>
          {WASTAGE_FACTORS.filter((w) => w.domain === d).map((w) => (
            <Row key={w.id} name={<Loc text={w.name} />} sub={`default ${pct(w.defaultValue)}`} changed={rc.wastage[d][w.id] !== w.defaultValue}>
              <NumField compact ariaLabel={w.name.en} value={rc.wastage[d][w.id]} onChange={(v) => setWaste(d, w.id, v)} min={0} max={1} unit="%" decimals={1} {...percent} />
            </Row>
          ))}
        </Block>

        <Block title={<Bi k="rate.consumables" />}>
          {CONSUMABLES.filter((c) => c.domain === d).map((c) => (
            <Row key={c.id} name={<Loc text={c.name} />} sub={`${c.basisLabel} · default ₹${c.defaultRate}`} changed={rc.consumableRates[c.id] !== DEF.consumableRates[c.id]}>
              <NumField compact ariaLabel={c.name.en} value={rc.consumableRates[c.id]} onChange={(v) => setCons(c.id, v)} min={0} max={MAX_MONEY} unit="₹" decimals={2} />
            </Row>
          ))}
        </Block>

        <Block title={<Bi k="rate.labour" />}>
          {CLUSTERS.filter((c) => c.domain === d).map((c) => {
            const v = rc.labourRates[c.id];
            return (
              <Row key={c.id} name={<Loc text={c.name} />} sub={v < FAIR_WAGE_FLOOR_PER_HR ? <span className="font-semibold text-warn">⚠ <Bi k="rate.fair" /></span> : `default ₹${DEF.labourRates[c.id]}/hr`} changed={v !== DEF.labourRates[c.id]}>
                <NumField compact ariaLabel={c.name.en} value={v} onChange={(x) => setLab(c.id, x)} min={0} max={100000} unit="₹/hr" decimals={0} className="[&_input]:pr-12" />
              </Row>
            );
          })}
          <Row name={<Bi k="rate.overhead" />} sub={`default ${pct(DEF.overheadPct[d], 0)}`} changed={rc.overheadPct[d] !== DEF.overheadPct[d]}>
            <NumField compact ariaLabel="Overhead" value={rc.overheadPct[d]} onChange={(v) => setOh(d, v)} min={0} max={1} unit="%" decimals={1} {...percent} />
          </Row>
        </Block>

        <Block title={<Bi k="rate.stock" />}>
          {(Object.keys(STOCK_CLASS_META) as StockClassId[])
            .filter((k) => STOCK_CLASS_META[k].domain === d)
            .map((k) => {
              const s = rc.stock[k];
              const def = DEF.stock[k];
              const fields: [keyof StockConfig, 'rate.stockLen' | 'rate.kerf' | 'rate.trim' | 'rate.minReuse', number, number][] = [
                ['lengthMm', 'rate.stockLen', 100, 60000],
                ['kerfMm', 'rate.kerf', 0, 500],
                ['endTrimMm', 'rate.trim', 0, 5000],
                ['minReusableMm', 'rate.minReuse', 0, 20000],
              ];
              return (
                <div key={k} className="border-t border-rule/70 px-3 py-2 first:border-t-0">
                  <div className="mb-1.5 text-[13px] font-semibold"><Loc text={STOCK_CLASS_META[k].label} /></div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {fields.map(([f, label, lo, hi]) => (
                      <NumField
                        key={f}
                        label={<span className="flex items-center gap-1">{s[f] !== def[f] && <i className="inline-block h-2 w-2 rounded-full bg-cobalt" />}<Bi k={label} /></span>}
                        value={s[f]}
                        onChange={(v) => setStock(k, { [f]: v })}
                        min={lo}
                        max={hi}
                        decimals={0}
                        unit="mm"
                      />
                    ))}
                  </div>
                </div>
              );
            })}
        </Block>
      </div>
    );
  };

  return (
    <div className="space-y-3">
      <div className="panel p-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 max-w-2xl">
            <h2 className="text-lg font-extrabold"><Bi k="rate.title" /></h2>
            <p className="text-[12px] text-ink-soft"><Bi k="rate.intro" /></p>
            <p className="mt-1 text-[11px] font-medium text-warn"><Bi k="rate.illustrative" /></p>
          </div>
          <button type="button" className="btn btn-sm" onClick={reset}><Bi k="act.reset" /></button>
        </div>
        <div role="tablist" aria-label="Rate card sections" className="mt-3 flex flex-wrap gap-1.5">
          {(['steel', 'timber', 'textile', 'global'] as const).map((s) => (
            <button key={s} role="tab" type="button" className="chip" aria-selected={section === s} onClick={() => setSection(s)}>
              {s === 'global' ? <Bi k="rate.global" /> : <Loc text={DOMAIN_META[s].label} />}
            </button>
          ))}
        </div>
      </div>

      {section === 'global' ? (
        <Block title={<Bi k="rate.global" />}>
          <Row name={<Bi k="rate.floor" />} sub={`default ${pct(DEF.marginFloorPct, 0)} · quotes below this margin raise a warning`} changed={rc.marginFloorPct !== DEF.marginFloorPct}>
            <NumField compact ariaLabel="Margin floor" value={rc.marginFloorPct} onChange={(v) => setRateCard((r) => ({ ...r, marginFloorPct: v }))} min={0} max={0.6} unit="%" decimals={1} {...percent} />
          </Row>
          <Row name={<Bi k="rate.thumb" />} sub={`default ${pct(DEF.thumbRulePct, 0)} · used for the "vs manual" comparison`} changed={rc.thumbRulePct !== DEF.thumbRulePct}>
            <NumField compact ariaLabel="Thumb rule" value={rc.thumbRulePct} onChange={(v) => setRateCard((r) => ({ ...r, thumbRulePct: v }))} min={0} max={1} unit="%" decimals={1} {...percent} />
          </Row>
        </Block>
      ) : (
        renderDomain(section)
      )}
    </div>
  );
}
