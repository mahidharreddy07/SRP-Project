import { Bi } from '../../data/i18n';
import { DOMAIN_META } from '../../data/presets';
import type { Cluster, Estimate, ProductTemplate } from '../../types/workshop';
import { dateShort } from '../../utils/format';

/** Short stable checksum so the drawing number visibly changes with the dimensions. */
function checksum(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h.toString(36).toUpperCase().padStart(4, '0').slice(-4);
}

export function drawingNumber(t: ProductTemplate, e: Estimate): string {
  const sig = JSON.stringify([e.params, e.gradeId]);
  return `KC-${DOMAIN_META[t.domain].code}-${t.code}-${checksum(sig)}`;
}

interface Props {
  template: ProductTemplate;
  cluster: Cluster;
  estimate: Estimate;
  gradeName: string;
  scale: string;
  netQtyText: string;
}

export function TitleBlock({ template: t, cluster, estimate: e, gradeName, scale, netQtyText }: Props) {
  const cell = 'border border-ink px-2 py-1';
  const lab = 'text-[9px] font-semibold uppercase tracking-wider text-ink-soft';
  return (
    <div className="num grid grid-cols-6 border-2 border-ink bg-white/70 text-[11px]" aria-label="Engineering title block">
      <div className={`${cell} col-span-6 flex items-center justify-between bg-ink text-paper sm:col-span-2`}>
        <span className="text-[13px] font-extrabold tracking-tight">KalaCraft // FabOS</span>
        <span className="text-[9px] opacity-70">NSS · SRP</span>
      </div>
      <div className={`${cell} col-span-6 sm:col-span-4`}>
        <div className={lab}><Bi k="title.title" /></div>
        <div className="font-sans text-[13px] font-bold">{t.name.en}</div>
        <div className="font-sans text-[10px] text-ink-soft">{cluster.name.en}</div>
      </div>
      <div className={`${cell} col-span-3 sm:col-span-2`}>
        <div className={lab}><Bi k="title.drawing" /></div>
        <div className="font-bold text-cobalt">{drawingNumber(t, e)}</div>
      </div>
      <div className={`${cell} col-span-3 sm:col-span-2`}>
        <div className={lab}><Bi k="title.size" /></div>
        <div className="font-bold">{e.build.geometry.overall}</div>
      </div>
      <div className={`${cell} col-span-3 sm:col-span-2`}>
        <div className={lab}><Bi k="title.qty" /></div>
        <div className="font-bold">{netQtyText}</div>
      </div>
      <div className={`${cell} col-span-3 sm:col-span-3`}>
        <div className={lab}><Bi k="title.material" /></div>
        <div className="truncate font-sans font-semibold">{gradeName}</div>
      </div>
      <div className={`${cell} col-span-3 sm:col-span-3`}>
        <div className={lab}><Bi k="title.std" /></div>
        <div className="font-bold">{t.standard}</div>
      </div>
      <div className={`${cell} col-span-3 sm:col-span-2`}>
        <div className={lab}><Bi k="title.scale" /></div>
        <div className="font-bold">{scale}</div>
      </div>
      <div className={`${cell} col-span-3 sm:col-span-2`}>
        <div className={lab}><Bi k="title.units" /> / <Bi k="title.tol" /></div>
        <div className="font-bold">mm · ±2</div>
      </div>
      <div className={`${cell} col-span-6 sm:col-span-2`}>
        <div className={lab}><Bi k="title.date" /> · Rev</div>
        <div className="font-bold">{dateShort(new Date().toISOString())} · A</div>
      </div>
    </div>
  );
}
