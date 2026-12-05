import { useEffect, useId, useMemo, useState } from 'react';
import { Bi, Loc, tx, useLang } from '../data/i18n';
import { CLUSTERS, CLUSTER_BY_ID, DOMAIN_META, MATERIAL_BY_ID, TEMPLATE_BY_ID, UNIT_OPTIONS } from '../data/presets';
import type { Cluster, ConfigState, Estimate, LengthUnit, ParamDef, ProductTemplate, RateCard } from '../types/workshop';
import { bomCsv, downloadText, safeFilename } from '../utils/csv';
import { rupees } from '../utils/format';
import { feetInches, fromUnit, toUnit, unitDecimals } from '../utils/units';
import { CostBreakdown } from './CostBreakdown';
import { NumField } from './NumField';

export interface CustomerInfo {
  customer: string;
  phone: string;
  notes: string;
}

interface Props {
  config: ConfigState;
  setConfig: (updater: (c: ConfigState) => ConfigState) => void;
  template: ProductTemplate;
  cluster: Cluster;
  estimate: Estimate;
  rateCard: RateCard;
  /** Returns the new order id. */
  onSaveOrder: (c: CustomerInfo) => string;
  onOpenJobCard: (c: CustomerInfo) => void;
}

const PHONE_RE = /^[6-9]\d{9}$/;

export function ConfiguratorPanel({ config, setConfig, template: t, cluster, estimate: e, rateCard, onSaveOrder, onOpenJobCard }: Props) {
  const lang = useLang();
  const formId = useId();
  const [cust, setCust] = useState<CustomerInfo>({ customer: '', phone: '', notes: '' });
  const [touched, setTouched] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(id);
  }, [toast]);

  const unit = config.dimUnit;
  const gradeId = e.gradeId;
  const hasErrors = e.issues.some((i) => i.level === 'error');
  const templates = cluster.templateIds.map((id) => TEMPLATE_BY_ID[id]);

  const nameError = cust.customer.trim().length < 2 ? 'Enter the customer name (min 2 letters)' : null;
  const phoneError = cust.phone.trim() !== '' && !PHONE_RE.test(cust.phone.trim()) ? 'Enter a valid 10-digit mobile number' : null;

  /* ---------- state updaters ---------- */
  const setCluster = (id: string) => {
    const c = CLUSTER_BY_ID[id];
    if (!c) return;
    setConfig((cfg) => {
      const tid = c.templateIds.includes(cfg.templateId) ? cfg.templateId : c.templateIds[0];
      return { ...cfg, clusterId: id, templateId: tid, dimUnit: TEMPLATE_BY_ID[tid].defaultUnit };
    });
  };
  const setTemplate = (id: string) =>
    setConfig((cfg) => ({ ...cfg, templateId: id, dimUnit: TEMPLATE_BY_ID[id].defaultUnit }));
  const setParam = (key: string, v: number) =>
    setConfig((cfg) => ({
      ...cfg,
      paramsByTemplate: { ...cfg.paramsByTemplate, [t.id]: { ...e.params, ...(cfg.paramsByTemplate[t.id] ?? {}), [key]: v } },
    }));
  const resetParams = () =>
    setConfig((cfg) => {
      const next = { ...cfg.paramsByTemplate };
      delete next[t.id];
      return { ...cfg, paramsByTemplate: next };
    });

  const customerForAction = (): CustomerInfo => ({ customer: cust.customer.trim(), phone: cust.phone.trim(), notes: cust.notes.trim() });

  const save = () => {
    setTouched(true);
    if (nameError || phoneError || hasErrors) return;
    const id = onSaveOrder(customerForAction());
    setToast(`${tx(lang, 'act.saved')} ${id}`);
    setCust({ customer: '', phone: '', notes: '' });
    setTouched(false);
  };

  const exportCsv = () => {
    const csv = bomCsv({ estimate: e, template: t, cluster, gradeName: MATERIAL_BY_ID[gradeId]?.name.en ?? gradeId });
    downloadText(`bom-${safeFilename(t.name.en)}-${new Date().toISOString().slice(0, 10)}.csv`, csv);
  };

  /* ---------- field renderers ---------- */
  const renderParam = (d: ParamDef) => {
    const value = e.params[d.key];
    const label = <Loc text={d.label} />;
    if (d.kind === 'select') {
      const id = `${formId}-${d.key}`;
      return (
        <div key={d.key}>
          <label htmlFor={id} className="label mb-1 block">{label}</label>
          <select id={id} className="field num" value={value} onChange={(ev) => setParam(d.key, Number(ev.target.value))}>
            {d.options?.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
      );
    }
    if (d.kind === 'length') {
      return (
        <NumField
          key={`${d.key}-${unit}`}
          label={label}
          value={value}
          onChange={(v) => setParam(d.key, v)}
          min={d.min}
          max={d.max}
          unit={unit}
          decimals={unitDecimals(unit)}
          toDisplay={(v) => toUnit(v, unit)}
          fromDisplay={(v) => fromUnit(v, unit)}
          hint={unit === 'mm' ? feetInches(value) : `${Math.round(value)} mm${unit === 'ft' ? ' · ' + feetInches(value) : ''}`}
        />
      );
    }
    return (
      <NumField
        key={d.key}
        label={label}
        value={value}
        onChange={(v) => setParam(d.key, v)}
        min={d.min}
        max={d.max}
        integer={d.integer}
        unit={d.unit}
        decimals={d.integer || d.step >= 1 ? 0 : 1}
        hint={d.hint ? <Loc text={d.hint} /> : undefined}
      />
    );
  };

  const derived = useMemo(() => e.build.derived, [e.build.derived]);
  const warnings = e.issues.filter((i) => i.level !== 'error');

  return (
    <div className="space-y-3">
      <section className="panel" aria-label="Configurator">
        <div className="panel-head">
          <h2 className="text-[13px] font-bold"><Bi k="cfg.title" /></h2>
          <button type="button" className="btn btn-sm" onClick={resetParams}><Bi k="act.reset" /></button>
        </div>
        <div className="space-y-3 p-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor={`${formId}-cl`} className="label mb-1 block"><Bi k="cfg.cluster" /></label>
              <select id={`${formId}-cl`} className="field" value={cluster.id} onChange={(ev) => setCluster(ev.target.value)}>
                {(['steel', 'timber', 'textile'] as const).map((d) => (
                  <optgroup key={d} label={DOMAIN_META[d].label.en}>
                    {CLUSTERS.filter((c) => c.domain === d).map((c) => (
                      <option key={c.id} value={c.id}>{lang === 'te' ? c.name.te : c.name.en}</option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor={`${formId}-tp`} className="label mb-1 block"><Bi k="cfg.template" /></label>
              <select id={`${formId}-tp`} className="field" value={t.id} onChange={(ev) => setTemplate(ev.target.value)}>
                {templates.map((x) => (
                  <option key={x.id} value={x.id}>{lang === 'te' ? x.name.te : x.name.en}</option>
                ))}
              </select>
            </div>
          </div>

          <p className="rounded border border-rule bg-paper-2 px-2.5 py-1.5 text-[12px] leading-snug text-ink-soft">
            <Loc text={cluster.blurb} /> <span className="num text-[11px] text-ink-faint">· {cluster.location} · {cluster.standards.join(' · ')}</span>
            <br />
            <Loc text={t.description} />
            <span className="num ml-1 text-[11px] text-ink-faint">
              · <Bi k="cfg.crew" /> {cluster.crewSize} · <Bi k="cfg.queue" /> {cluster.queueDays}d
            </span>
          </p>

          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="label"><Bi k="cfg.dims" /></h3>
              <div role="group" aria-label={tx(lang, 'cfg.unit')} className="flex gap-1">
                {UNIT_OPTIONS.map((u: LengthUnit) => (
                  <button
                    key={u}
                    type="button"
                    className="chip !min-h-[32px] !px-2.5 num"
                    aria-pressed={unit === u}
                    onClick={() => setConfig((c) => ({ ...c, dimUnit: u }))}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">{t.params.map(renderParam)}</div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor={`${formId}-gr`} className="label mb-1 block"><Bi k="cfg.grade" /></label>
              <select
                id={`${formId}-gr`}
                className="field"
                value={gradeId}
                onChange={(ev) => setConfig((c) => ({ ...c, gradeByTemplate: { ...c.gradeByTemplate, [t.id]: ev.target.value } }))}
              >
                {t.gradeIds.map((id) => {
                  const m = MATERIAL_BY_ID[id];
                  return (
                    <option key={id} value={id}>
                      {(lang === 'te' ? m.name.te : m.name.en)} — {rupees(rateCard.materialRates[id] ?? m.defaultRate)}/{m.unit}
                    </option>
                  );
                })}
              </select>
            </div>
            <NumField
              label={<Bi k="cfg.qty" />}
              value={e.quantity}
              onChange={(v) => setConfig((c) => ({ ...c, quantity: v }))}
              min={1}
              max={500}
              integer
              unit="nos"
            />
          </div>

          <div>
            <div className="grid grid-cols-[1fr_auto] items-end gap-3">
              <div>
                <label htmlFor={`${formId}-mg`} className="label mb-1 block"><Bi k="cfg.margin" /></label>
                <input
                  id={`${formId}-mg`}
                  type="range"
                  min={0}
                  max={50}
                  step={1}
                  value={Math.round(config.marginPct * 100)}
                  onChange={(ev) => setConfig((c) => ({ ...c, marginPct: Number(ev.target.value) / 100 }))}
                  className="h-11 w-full accent-cobalt"
                  aria-valuetext={`${Math.round(config.marginPct * 100)} percent`}
                />
              </div>
              <NumField
                className="w-24"
                compact
                ariaLabel={tx(lang, 'cfg.margin')}
                value={config.marginPct}
                onChange={(v) => setConfig((c) => ({ ...c, marginPct: v }))}
                min={0}
                max={0.6}
                unit="%"
                decimals={0}
                toDisplay={(v) => v * 100}
                fromDisplay={(v) => v / 100}
              />
            </div>
            <p className="num text-[11px] text-ink-faint">
              Quote = break-even ÷ (1 − margin) · floor {Math.round(rateCard.marginFloorPct * 100)}%
            </p>
          </div>
        </div>
      </section>

      <section className="panel" aria-label="Derived figures">
        <div className="panel-head">
          <h3 className="text-[13px] font-bold"><Bi k="cfg.derived" /></h3>
          <span className="num text-[11px] text-ink-soft">{e.build.geometry.overall}</span>
        </div>
        <dl className="grid grid-cols-2 gap-px bg-rule sm:grid-cols-3">
          {derived.map((d) => (
            <div key={d.key} className="bg-paper p-2">
              <dt className="text-[10px] font-semibold uppercase tracking-wide text-ink-faint"><Loc text={d.label} /></dt>
              <dd className="num text-[14px] font-semibold">
                {typeof d.value === 'number' ? d.value.toLocaleString('en-IN') : d.value}
                {d.unit && <span className="ml-1 text-[11px] font-medium text-ink-soft">{d.unit}</span>}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {warnings.length > 0 && (
        <section className="panel border-warn" aria-label="Checks">
          <div className="panel-head !bg-amber-50"><h3 className="text-[13px] font-bold text-warn"><Bi k="issues.title" /></h3></div>
          <ul className="space-y-1 p-3 text-[12px]">
            {warnings.map((i, k) => (
              <li key={k} className={i.level === 'warn' ? 'text-warn' : 'text-ink-soft'}>
                {i.level === 'warn' ? '⚠ ' : 'ℹ '}
                {i.message}
              </li>
            ))}
          </ul>
        </section>
      )}

      <CostBreakdown estimate={e} />

      <section className="panel" aria-label="Customer and order">
        <div className="panel-head"><h3 className="text-[13px] font-bold"><Bi k="cust.title" /></h3></div>
        <div className="grid gap-3 p-3 sm:grid-cols-2">
          <div>
            <label htmlFor={`${formId}-cn`} className="label mb-1 block"><Bi k="cust.name" /></label>
            <input
              id={`${formId}-cn`}
              className="field"
              autoComplete="name"
              maxLength={80}
              value={cust.customer}
              aria-invalid={touched && nameError ? true : undefined}
              onChange={(ev) => setCust((c) => ({ ...c, customer: ev.target.value }))}
            />
            {touched && nameError && <p role="alert" className="mt-1 text-[11px] font-medium text-danger">{nameError}</p>}
          </div>
          <div>
            <label htmlFor={`${formId}-cp`} className="label mb-1 block"><Bi k="cust.phone" /></label>
            <input
              id={`${formId}-cp`}
              className="field num"
              inputMode="tel"
              autoComplete="tel-national"
              maxLength={10}
              value={cust.phone}
              aria-invalid={phoneError ? true : undefined}
              onChange={(ev) => setCust((c) => ({ ...c, phone: ev.target.value.replace(/\D/g, '') }))}
            />
            {phoneError && <p role="alert" className="mt-1 text-[11px] font-medium text-danger">{phoneError}</p>}
          </div>
          <div className="sm:col-span-2">
            <label htmlFor={`${formId}-ct`} className="label mb-1 block"><Bi k="cust.notes" /></label>
            <textarea
              id={`${formId}-ct`}
              className="field !min-h-[64px] py-2"
              rows={2}
              maxLength={400}
              value={cust.notes}
              onChange={(ev) => setCust((c) => ({ ...c, notes: ev.target.value }))}
            />
          </div>
        </div>
        <div className="grid gap-2 border-t border-rule p-3 sm:grid-cols-3">
          <button type="button" className="btn btn-primary" onClick={save} disabled={hasErrors}>
            <Bi k="act.save" />
          </button>
          <button type="button" className="btn" onClick={exportCsv}>
            ⤓ <Bi k="act.csv" />
          </button>
          <button type="button" className="btn btn-ink" onClick={() => onOpenJobCard(customerForAction())}>
            ⎙ <Bi k="act.jobcard" />
          </button>
        </div>
        {hasErrors && <p role="alert" className="px-3 pb-3 text-[12px] font-medium text-danger">Fix the drawing errors above before saving this job.</p>}
        <p className="sr-only" aria-live="polite">{toast}</p>
        {toast && (
          <p className="mx-3 mb-3 rounded border border-good bg-emerald-50 px-3 py-2 text-[12px] font-semibold text-good">✓ {toast}</p>
        )}
      </section>
    </div>
  );
}
