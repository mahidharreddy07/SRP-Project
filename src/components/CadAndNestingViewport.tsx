import { useCallback, useState } from 'react';
import { Bi, Loc } from '../data/i18n';
import { MATERIAL_BY_ID } from '../data/presets';
import type { Cluster, Estimate, ProductTemplate } from '../types/workshop';
import { num } from '../utils/format';
import { ResponsiveDrawing, scaleLabel } from './cad/DrawingView';
import { NestingPlan } from './cad/NestingPlan';
import { TitleBlock } from './cad/TitleBlock';

export type ViewMode = 'cad' | 'nest';

interface Props {
  mode: ViewMode;
  onModeChange: (m: ViewMode) => void;
  template: ProductTemplate;
  cluster: Cluster;
  estimate: Estimate;
}

/** Net quantity text for the title block (kg of steel / CFT of timber / g of yarn). */
export function netQtyText(e: Estimate): string {
  const lines = e.quote.materialLines;
  if (lines.length === 0) return '—';
  const unit = lines[0].unit;
  const total = lines.reduce((s, l) => s + l.qNet, 0) / e.quantity;
  if (unit === 'kg' && total < 5) return `${num(total * 1000, 0)} g /unit`;
  return `${num(total, 2)} ${unit} /unit`;
}

export function CadAndNestingViewport({ mode, onModeChange, template, cluster, estimate }: Props) {
  const [scale, setScale] = useState(0);
  const onScale = useCallback((s: number) => setScale((prev) => (Math.abs(prev - s) > 1e-4 ? s : prev)), []);
  const [main, ...secondary] = estimate.build.geometry.views;
  const gradeName = MATERIAL_BY_ID[estimate.gradeId]?.name.en ?? estimate.gradeId;
  const errors = estimate.issues.filter((i) => i.level === 'error');

  return (
    <section className="panel overflow-hidden" aria-label="Visual workbench">
      <div className="panel-head">
        <div role="tablist" aria-label="Workbench view" className="flex gap-1.5">
          {(
            [
              ['cad', 'view.cad'],
              ['nest', 'view.nest'],
            ] as const
          ).map(([m, k]) => (
            <button
              key={m}
              role="tab"
              type="button"
              aria-selected={mode === m}
              className="chip"
              onClick={() => onModeChange(m)}
            >
              <Bi k={k} />
            </button>
          ))}
        </div>
        <div className="hidden min-w-0 truncate text-right text-[12px] font-semibold sm:block">
          <Loc text={template.name} />
        </div>
      </div>

      {errors.length > 0 && (
        <ul role="alert" className="space-y-1 border-b border-danger bg-red-50 px-3 py-2 text-[12px] font-medium text-danger">
          {errors.map((i, k) => (
            <li key={k}>⚠ {i.message}</li>
          ))}
        </ul>
      )}

      <div className="p-3">
        {mode === 'cad' ? (
          <div className="space-y-3">
            <figure className="m-0 rounded border border-rule bg-paper p-2">
              <figcaption className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="label !text-cobalt">{main.title}</span>
                <span className="num text-[11px] text-ink-soft">{main.notes[0]}</span>
              </figcaption>
              <ResponsiveDrawing view={main} onScale={onScale} />
              {main.notes.slice(1).map((n, i) => (
                <p key={i} className="num text-[11px] text-ink-soft">
                  {n}
                </p>
              ))}
              {main.pitch && <p className="num text-[11px] font-semibold text-cobalt">▲ {main.pitch.label}</p>}
            </figure>

            {secondary.length > 0 && (
              <div className={`grid gap-3 ${secondary.length > 1 ? 'sm:grid-cols-2' : ''}`}>
                {secondary.map((v) => (
                  <figure key={v.id} className="m-0 rounded border border-rule bg-paper p-2">
                    <figcaption className="label mb-1 !text-cobalt">{v.title}</figcaption>
                    <ResponsiveDrawing view={v} />
                    {v.notes.map((n, i) => (
                      <p key={i} className="num text-[11px] text-ink-soft">
                        {n}
                      </p>
                    ))}
                  </figure>
                ))}
              </div>
            )}

            <TitleBlock
              template={template}
              cluster={cluster}
              estimate={estimate}
              gradeName={gradeName}
              scale={scaleLabel(scale)}
              netQtyText={netQtyText(estimate)}
            />
          </div>
        ) : (
          <NestingPlan estimate={estimate} />
        )}
      </div>
    </section>
  );
}
