import { useCallback, useMemo, useState } from 'react';
import { ArtisanRateCardModalOrTab } from './components/ArtisanRateCardModalOrTab';
import { CadAndNestingViewport, type ViewMode } from './components/CadAndNestingViewport';
import { ConfiguratorPanel, type CustomerInfo } from './components/ConfiguratorPanel';
import { FloorLedger } from './components/FloorLedger';
import { JobCard, type JobCardData } from './components/JobCard';
import { TopTelemetryBar } from './components/TopTelemetryBar';
import { Bi, LangProvider, type TKey } from './data/i18n';
import { CLUSTER_BY_ID, MATERIAL_BY_ID, TEMPLATE_BY_ID } from './data/presets';
import type { JobOrder } from './types/workshop';
import { estimate, estimateByIds } from './utils/estimationEngine';
import { createOrder } from './utils/ledger';
import { KEYS, sanitizeConfig, sanitizeLang, sanitizeLedger, sanitizeRateCard, usePersistentState } from './utils/storage';

type Tab = 'estimator' | 'rates' | 'ledger';

const TABS: [Tab, TKey, string][] = [
  ['estimator', 'nav.estimator', '◰'],
  ['rates', 'nav.rates', '₹'],
  ['ledger', 'nav.ledger', '☰'],
];

export default function App() {
  const [config, setConfig] = usePersistentState(KEYS.config, sanitizeConfig);
  const [rateCard, setRateCard] = usePersistentState(KEYS.rateCard, sanitizeRateCard);
  const [ledger, setLedger] = usePersistentState(KEYS.ledger, sanitizeLedger);
  const [lang, setLang] = usePersistentState(KEYS.lang, sanitizeLang);
  const [tab, setTab] = useState<Tab>('estimator');
  const [mode, setMode] = useState<ViewMode>('cad');
  const [jobCard, setJobCard] = useState<JobCardData | null>(null);

  const template = TEMPLATE_BY_ID[config.templateId];
  const cluster = CLUSTER_BY_ID[config.clusterId];
  const gradeId = config.gradeByTemplate[template.id] ?? template.defaultGradeId;

  const est = useMemo(
    () =>
      estimate({
        template,
        cluster,
        rateCard,
        params: config.paramsByTemplate[template.id] ?? {},
        gradeId,
        quantity: config.quantity,
        marginPct: config.marginPct,
      }),
    [template, cluster, rateCard, config.paramsByTemplate, config.quantity, config.marginPct, gradeId],
  );

  const gradeName = MATERIAL_BY_ID[est.gradeId]?.name.en ?? est.gradeId;

  const saveOrder = (c: CustomerInfo): string => {
    const order = createOrder({
      seq: ledger.nextSeq,
      inputs: {
        clusterId: cluster.id,
        templateId: template.id,
        gradeId: est.gradeId,
        quantity: est.quantity,
        marginPct: config.marginPct,
        params: est.params,
      },
      estimate: est,
      customer: c.customer,
      phone: c.phone,
      notes: c.notes,
    });
    setLedger((l) => ({ nextSeq: Math.max(l.nextSeq, ledger.nextSeq) + 1, orders: [order, ...l.orders] }));
    return order.id;
  };

  const openDraftJobCard = (c: CustomerInfo) =>
    setJobCard({
      estimate: est,
      template,
      cluster,
      gradeName,
      customer: c.customer,
      phone: c.phone,
      notes: c.notes,
      createdAt: new Date().toISOString(),
    });

  const openOrderJobCard = (o: JobOrder) => {
    const e = estimateByIds({ ...o.inputs, rateCard });
    const t = TEMPLATE_BY_ID[o.inputs.templateId];
    const cl = CLUSTER_BY_ID[o.inputs.clusterId];
    if (!e || !t || !cl) return;
    setJobCard({
      estimate: e,
      template: t,
      cluster: cl,
      gradeName: MATERIAL_BY_ID[e.gradeId]?.name.en ?? e.gradeId,
      customer: o.customer,
      phone: o.phone,
      notes: o.notes,
      orderId: o.id,
      status: o.status,
      createdAt: o.createdAt,
      quotedTotal: o.quotedTotal,
    });
  };

  const closeJobCard = useCallback(() => setJobCard(null), []);
  const openCount = ledger.orders.filter((o) => o.status !== 'Ready for Pickup').length;

  return (
    <LangProvider lang={lang}>
      <div className="min-h-dvh">
        <TopTelemetryBar estimate={est} lang={lang} onToggleLang={() => setLang((l) => (l === 'en' ? 'te' : 'en'))} />

        <nav className="no-print mx-auto mt-3 max-w-[1400px] px-3 sm:px-5" aria-label="Sections">
          <div role="tablist" className="grid grid-cols-3 gap-1.5 sm:inline-flex">
            {TABS.map(([id, key, icon]) => (
              <button
                key={id}
                role="tab"
                type="button"
                aria-selected={tab === id}
                className="chip !min-h-[44px] justify-center !rounded-md sm:px-5"
                onClick={() => setTab(id)}
              >
                <span aria-hidden>{icon}</span>
                <Bi k={key} />
                {id === 'ledger' && openCount > 0 && (
                  <span className="num rounded-full bg-cobalt px-1.5 text-[10px] font-bold text-white">{openCount}</span>
                )}
              </button>
            ))}
          </div>
        </nav>

        <main className="no-print mx-auto max-w-[1400px] px-3 pb-10 pt-3 sm:px-5">
          {tab === 'estimator' && (
            <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
              <div className="min-w-0 lg:sticky lg:top-[112px] lg:max-h-[calc(100dvh-124px)] lg:overflow-y-auto lg:pr-1">
                <CadAndNestingViewport mode={mode} onModeChange={setMode} template={template} cluster={cluster} estimate={est} />
              </div>
              <div className="min-w-0">
                <ConfiguratorPanel
                  config={config}
                  setConfig={setConfig}
                  template={template}
                  cluster={cluster}
                  estimate={est}
                  rateCard={rateCard}
                  onSaveOrder={saveOrder}
                  onOpenJobCard={openDraftJobCard}
                />
              </div>
            </div>
          )}
          {tab === 'rates' && <ArtisanRateCardModalOrTab rateCard={rateCard} setRateCard={setRateCard} />}
          {tab === 'ledger' && <FloorLedger ledger={ledger} setLedger={setLedger} rateCard={rateCard} onOpenJobCard={openOrderJobCard} />}
        </main>

        <footer className="no-print border-t border-rule bg-paper-2/70 px-3 py-4 text-center text-[11px] text-ink-soft sm:px-5">
          <p className="font-semibold text-ink"><Bi k="foot.srp" /></p>
          <p><Bi k="foot.theme" /></p>
          <p className="mx-auto mt-1 max-w-2xl"><Bi k="foot.disclaimer" /></p>
        </footer>

        {jobCard && <JobCard data={jobCard} onClose={closeJobCard} />}
      </div>
    </LangProvider>
  );
}
