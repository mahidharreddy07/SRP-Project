import type { ReactNode } from 'react';
import { Bi, tx, type TKey } from '../data/i18n';
import type { Estimate, Lang } from '../types/workshop';
import { pct, rupees } from '../utils/format';

interface Props {
  estimate: Estimate;
  lang: Lang;
  onToggleLang: () => void;
}

function Metric({ k, sub, value, tone, subText }: { k: TKey; sub: TKey; value: ReactNode; tone?: 'good' | 'warn' | 'cobalt'; subText?: string }) {
  const color = tone === 'good' ? 'text-good' : tone === 'warn' ? 'text-warn' : tone === 'cobalt' ? 'text-cobalt' : 'text-ink';
  return (
    <div className="min-w-0 border-l border-rule px-2 py-1.5 first:border-l-0 sm:px-4">
      <div className="label !text-[9.5px] leading-tight sm:!text-[11px]">
        <Bi k={k} />
      </div>
      <div className={`num truncate text-[17px] font-bold leading-tight sm:text-2xl ${color}`}>{value}</div>
      <div className="hidden truncate text-[10.5px] text-ink-faint sm:block">
        {subText && <span className="num">{subText} </span>}
        <Bi k={sub} />
      </div>
    </div>
  );
}

export function TopTelemetryBar({ estimate: e, lang, onToggleLang }: Props) {
  const hasNest = e.nesting.length > 0;
  const yieldTone = !hasNest ? undefined : e.stockYield >= 0.9 ? 'good' : e.stockYield >= 0.75 ? undefined : 'warn';
  return (
    <header className="no-print sticky top-0 z-40 border-b-2 border-ink bg-paper/95 backdrop-blur" role="banner">
      <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-2 px-3 pt-2 sm:px-5">
        <div className="min-w-0">
          <h1 className="truncate text-[15px] font-extrabold leading-none tracking-tight sm:text-lg">
            KalaCraft <span className="text-cobalt">//</span> FabOS
          </h1>
          <p className="mt-0.5 hidden truncate text-[11px] text-ink-soft sm:block">
            Parametric blueprint · 1D nesting · cost · job tracker — Tirupati artisan clusters
          </p>
        </div>
        <button
          type="button"
          onClick={onToggleLang}
          aria-pressed={lang === 'te'}
          aria-label={tx(lang, 'lang.toggle')}
          className="btn btn-sm shrink-0 !rounded-full"
          title="English / తెలుగు-Assisted"
        >
          <span className={lang === 'en' ? 'font-extrabold text-cobalt' : 'text-ink-faint'}>EN</span>
          <span className="text-ink-faint">/</span>
          <span className={lang === 'te' ? 'font-extrabold text-cobalt' : 'text-ink-faint'}>తెలుగు</span>
          <span className="hidden -ml-1.5 text-[10px] font-medium text-ink-soft sm:inline">-Assisted</span>
        </button>
      </div>
      <div className="mx-auto mt-1 grid max-w-[1400px] grid-cols-4 px-1 sm:px-3" aria-live="polite">
        <Metric
          k="tele.yield"
          sub="tele.yield.sub"
          value={hasNest ? pct(e.stockYield) : '—'}
          tone={yieldTone as 'good' | 'warn' | undefined}
        />
        <Metric k="tele.scrap" sub="tele.scrap.sub" value={rupees(e.scrapLoss)} tone={e.scrapLoss > 0 ? 'warn' : undefined} />
        <Metric k="tele.quote" sub="tele.quote.sub" value={rupees(e.quote.quote)} tone="cobalt" />
        <Metric
          k="tele.lead"
          sub="tele.lead.sub"
          subText={e.labourHours.toFixed(1)}
          value={
            <>
              {e.leadTimeDays}
              <span className="text-[0.55em] font-semibold text-ink-soft"> {e.leadTimeDays === 1 ? 'day' : 'days'}</span>
            </>
          }
        />
      </div>
    </header>
  );
}
