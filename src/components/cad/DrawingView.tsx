import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import type { DimSpec, DrawRect, DrawView } from '../../types/workshop';

const PX_PER_MM_96DPI = 96 / 25.4;
const DIM_GAP = 20; // px from part to first dimension line
const DIM_STEP = 26; // px between stacked dimension lines

/** Measure the width of an element (ResizeObserver). */
export function useElementWidth<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(Math.floor(el.getBoundingClientRect().width));
    const ro = new ResizeObserver((entries) => {
      const w = Math.floor(entries[0].contentRect.width);
      setWidth((prev) => (Math.abs(prev - w) >= 1 ? w : prev));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

function bounds(view: DrawView) {
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  const add = (x: number, y: number) => {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  };
  for (const r of view.rects) {
    add(r.x, r.y);
    add(r.x + r.w, r.y + r.h);
  }
  for (const l of view.lines) {
    add(l.x1, l.y1);
    add(l.x2, l.y2);
  }
  if (!Number.isFinite(minX)) return null;
  return { minX, minY, maxX, maxY, w: Math.max(1, maxX - minX), h: Math.max(1, maxY - minY) };
}

function sidePad(dims: DimSpec[], side: DimSpec['side']) {
  const on = dims.filter((d) => d.side === side);
  if (on.length === 0) return 14;
  const levels = Math.max(...on.map((d) => d.level)) + 1;
  return DIM_GAP + levels * DIM_STEP + 8;
}

interface Props {
  view: DrawView;
  width: number;
  /** Cap on total height in px (main view defaults to 560). */
  maxHeight?: number;
  onScale?: (pxPerMm: number) => void;
}

export function DrawingView({ view, width, maxHeight, onScale }: Props) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const geom = useMemo(() => {
    const b = bounds(view);
    if (!b || width < 40) return null;
    const padL = sidePad(view.dims, 'left') + 4;
    const padR = sidePad(view.dims, 'right') + 4;
    const padT = sidePad(view.dims, 'top') + (view.pitch ? 6 : 0);
    const padB = sidePad(view.dims, 'bottom');
    const cap = view.maxHeightPx ?? maxHeight ?? 560;
    const sW = (width - padL - padR) / b.w;
    const sH = (cap - padT - padB) / b.h;
    const s = Math.max(0.001, Math.min(sW, sH));
    const drawW = b.w * s;
    const drawH = b.h * s;
    const ox = padL + (width - padL - padR - drawW) / 2;
    const oy = padT;
    return { b, s, ox, oy, drawW, drawH, svgH: Math.ceil(drawH + padT + padB) };
  }, [view, width, maxHeight]);

  useEffect(() => {
    if (geom && onScale) onScale(geom.s);
  }, [geom?.s, onScale]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!geom) return <div style={{ height: 120 }} aria-hidden />;
  const { b, s, ox, oy, svgH } = geom;
  const X = (x: number) => ox + (x - b.minX) * s;
  const Y = (y: number) => oy + (y - b.minY) * s;

  const rectEl = (r: DrawRect, i: number) => {
    // Thin members (e.g. 10 mm pickets on a phone) must remain visible: enforce a 1.6 px floor.
    let w = r.w * s;
    let h = r.h * s;
    let x = X(r.x);
    let y = Y(r.y);
    if (w < 1.6) {
      x -= (1.6 - w) / 2;
      w = 1.6;
    }
    if (h < 1.6) {
      y -= (1.6 - h) / 2;
      h = 1.6;
    }
    const common = { x, y, width: w, height: h, vectorEffect: 'non-scaling-stroke' as const };
    switch (r.kind) {
      case 'member':
        return <rect key={i} {...common} fill="#fff" stroke="#14171a" strokeWidth={1.3} />;
      case 'bar':
        return <rect key={i} {...common} fill="#dbe5fb" stroke="#1d4ed8" strokeWidth={1} />;
      case 'horn':
        return <rect key={i} {...common} fill={`url(#${uid}hatch)`} stroke="#4a5057" strokeWidth={1} strokeDasharray="4 3" />;
      case 'panel':
        return (
          <g key={i}>
            <rect {...common} fill="#ecebe3" stroke="#4a5057" strokeWidth={1.1} />
            {w > 24 && h > 24 && (
              <rect x={x + 5} y={y + 5} width={w - 10} height={h - 10} fill="none" stroke="#7b8088" strokeWidth={0.8} vectorEffect="non-scaling-stroke" />
            )}
            {r.label && w > 60 && (
              <text x={x + w / 2} y={y + h / 2} textAnchor="middle" dominantBaseline="middle" className="num" fontSize={10} fill="#1e3a8a">
                {r.label}
              </text>
            )}
          </g>
        );
      case 'cloth':
        return <rect key={i} {...common} fill={`url(#${uid}weave)`} stroke="#14171a" strokeWidth={1.3} />;
      case 'zari':
        return <rect key={i} {...common} fill="#d9b44a" fillOpacity={0.8} stroke="#8a6d1a" strokeWidth={1} />;
      case 'hole':
        return <rect key={i} {...common} fill="#f6f5f0" stroke="#4a5057" strokeWidth={1} strokeDasharray="3 2" />;
      case 'section':
        return <rect key={i} {...common} fill={`url(#${uid}hatch)`} stroke="#14171a" strokeWidth={1.5} />;
      case 'finished':
        return <rect key={i} {...common} fill="none" stroke="#1d4ed8" strokeWidth={1} strokeDasharray="4 2" />;
      case 'blank':
        return <rect key={i} {...common} fill="rgb(29 78 216 / 0.07)" stroke="#14171a" strokeWidth={1.5} />;
    }
  };

  const dimEl = (d: DimSpec, i: number) => {
    const horizontal = d.side === 'top' || d.side === 'bottom';
    const [ax, ay] = d.a;
    const [bx, by] = d.b;
    const level = d.level * DIM_STEP;
    const color = d.emphasis ? '#1e3a8a' : '#4a5057';
    const sw = d.emphasis ? 1.2 : 0.9;
    const t = 4; // tick half-length
    if (horizontal) {
      const sign = d.side === 'bottom' ? 1 : -1;
      const refY = Y(ay);
      const lineY = refY + sign * (DIM_GAP + level);
      const x1 = X(ax);
      const x2 = X(bx);
      const midX = (x1 + x2) / 2;
      return (
        <g key={`d${i}`} stroke={color} strokeWidth={sw} fill="none">
          <line x1={x1} y1={refY + sign * 3} x2={x1} y2={lineY + sign * 5} />
          <line x1={x2} y1={refY + sign * 3} x2={x2} y2={lineY + sign * 5} />
          <line x1={x1} y1={lineY} x2={x2} y2={lineY} />
          <line x1={x1 - t} y1={lineY + t} x2={x1 + t} y2={lineY - t} strokeWidth={1.6} />
          <line x1={x2 - t} y1={lineY + t} x2={x2 + t} y2={lineY - t} strokeWidth={1.6} />
          <text x={midX} y={lineY - 4} textAnchor="middle" className="num" fontSize={10.5} fill={color} stroke="#f6f5f0" strokeWidth={3} paintOrder="stroke" fontWeight={d.emphasis ? 700 : 500}>
            {d.text}
          </text>
        </g>
      );
    }
    const sign = d.side === 'right' ? 1 : -1;
    const refX = X(ax);
    const lineX = refX + sign * (DIM_GAP + level);
    const y1 = Y(ay);
    const y2 = Y(by);
    const midY = (y1 + y2) / 2;
    return (
      <g key={`d${i}`} stroke={color} strokeWidth={sw} fill="none">
        <line x1={refX + sign * 3} y1={y1} x2={lineX + sign * 5} y2={y1} />
        <line x1={refX + sign * 3} y1={y2} x2={lineX + sign * 5} y2={y2} />
        <line x1={lineX} y1={y1} x2={lineX} y2={y2} />
        <line x1={lineX - t} y1={y1 + t} x2={lineX + t} y2={y1 - t} strokeWidth={1.6} />
        <line x1={lineX - t} y1={y2 + t} x2={lineX + t} y2={y2 - t} strokeWidth={1.6} />
        <text
          x={lineX - 4}
          y={midY}
          textAnchor="middle"
          className="num"
          fontSize={10.5}
          fill={color}
          stroke="#f6f5f0"
          strokeWidth={3}
          paintOrder="stroke"
          fontWeight={d.emphasis ? 700 : 500}
          transform={`rotate(-90 ${lineX - 4} ${midY})`}
        >
          {d.text}
        </text>
      </g>
    );
  };

  // Thin out pitch ticks when they would be closer than 4 px.
  let tickEls: ReactElement[] = [];
  if (view.pitch && view.pitch.xs.length > 1) {
    const spacing = (view.pitch.xs[1] - view.pitch.xs[0]) * s;
    const every = Math.max(1, Math.ceil(4 / Math.max(spacing, 0.01)));
    tickEls = view.pitch.xs
      .filter((_, i) => i % every === 0)
      .map((x, i) => (
        <path key={`t${i}`} d={`M${X(x)} ${Y(view.pitch!.y) - 3} l-3 -6 h6 z`} fill="#1d4ed8" />
      ));
  }

  return (
    <svg
      width={width}
      height={svgH}
      viewBox={`0 0 ${width} ${svgH}`}
      role="img"
      aria-label={`${view.title}: ${view.notes.join('. ')}`}
      className="block"
    >
      <defs>
        <pattern id={`${uid}hatch`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="6" stroke="#14171a" strokeWidth="1" opacity="0.55" />
        </pattern>
        <pattern id={`${uid}weave`} width="5" height="5" patternUnits="userSpaceOnUse">
          <path d="M0 2.5H5M2.5 0V5" stroke="#1d4ed8" strokeWidth="0.5" opacity="0.28" />
        </pattern>
      </defs>
      {view.rects.map(rectEl)}
      {view.lines.map((l, i) => {
        const base = { x1: X(l.x1), y1: Y(l.y1), x2: X(l.x2), y2: Y(l.y2), vectorEffect: 'non-scaling-stroke' as const };
        if (l.kind === 'bend') return <line key={`l${i}`} {...base} stroke="#1d4ed8" strokeWidth={1} strokeDasharray="6 3" />;
        if (l.kind === 'centre') return <line key={`l${i}`} {...base} stroke="#1d4ed8" strokeWidth={0.8} strokeDasharray="12 3 2 3" />;
        if (l.kind === 'weave') return <line key={`l${i}`} {...base} stroke="#14171a" strokeWidth={0.5} opacity={0.18} />;
        return <line key={`l${i}`} {...base} stroke="#14171a" strokeWidth={1.2} />;
      })}
      {tickEls}
      {view.dims.map(dimEl)}
    </svg>
  );
}

/** Self-measuring wrapper: fills its container and reports the screen scale. */
export function ResponsiveDrawing({ view, maxHeight, onScale }: { view: DrawView; maxHeight?: number; onScale?: (s: number) => void }) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  return (
    <div ref={ref} className="w-full">
      <DrawingView view={view} width={width} maxHeight={maxHeight} onScale={onScale} />
    </div>
  );
}

/** Nearest "nice" drawing scale label for a given px/mm on a 96-dpi screen. */
export function scaleLabel(pxPerMm: number): string {
  if (!pxPerMm) return '—';
  const ratio = PX_PER_MM_96DPI / pxPerMm; // 1 : ratio
  const nice = [1, 2, 5, 10, 20, 25, 50, 75, 100, 150, 200, 250, 500, 1000];
  const pick = nice.reduce((best, n) => (Math.abs(Math.log(n / ratio)) < Math.abs(Math.log(best / ratio)) ? n : best));
  return pick === 1 ? '1:1' : `≈ 1:${pick}`;
}
