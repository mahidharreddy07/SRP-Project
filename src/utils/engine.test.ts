import { describe, expect, it } from 'vitest';
import { CLUSTERS, TEMPLATES, defaultRateCard, MATERIAL_BY_ID, STEEL_DENSITY } from '../data/presets';
import { estimate, estimateByIds, roundQuote, sanitizeParams } from './estimationEngine';
import { nestFFD } from './nestingOptimizer';
import { bendAllowance, bendDeduction, rhsKgPerM } from './builders/steel';
import { cft } from './builders/timber';
import { yarnMassKg } from './builders/textile';

const params = { stockLengthMm: 6000, kerfMm: 3, endTrimMm: 0, minReusableMm: 250 };

describe('nestFFD', () => {
  it('conserves length on every bar: stock = trim + utilised + kerf + offcut', () => {
    const r = nestFFD(
      [
        { id: 'a', label: 'A', lengthMm: 1420, qty: 9 },
        { id: 'b', label: 'B', lengthMm: 1490, qty: 5 },
        { id: 'c', label: 'C', lengthMm: 2250, qty: 3 },
      ],
      { ...params, endTrimMm: 10 },
    );
    for (const b of r.bars) {
      expect(b.trimMm + b.utilizedMm + b.kerfMm + b.offcutMm).toBeCloseTo(b.stockLengthMm, 6);
      const segTotal = b.segments.reduce((s, x) => s + x.lengthMm, 0);
      expect(segTotal).toBeCloseTo(b.stockLengthMm, 6);
    }
    const placed = r.bars.reduce((s, b) => s + b.pieces.length, 0);
    expect(placed).toBe(17);
  });

  it('packs first-fit decreasing and never exceeds the usable length', () => {
    const r = nestFFD([{ id: 'x', label: 'X', lengthMm: 1999, qty: 3 }], params);
    // 2 × 1999 + 1 kerf = 3999 fits, 3 × 1999 + 2 kerf = 6003 does not -> 2 bars
    expect(r.barCount).toBe(2);
    expect(r.bars[0].pieces).toHaveLength(2);
  });

  it('needs no final cut when pieces end exactly on the bar end', () => {
    const r = nestFFD([{ id: 'x', label: 'X', lengthMm: 1998.5, qty: 3 }], { ...params, kerfMm: 3 });
    // 3 × 1998.5 + 2 × 3 = 6001.5 > 6000 -> must split; use exact fit instead:
    expect(r.barCount).toBe(2);
    const exact = nestFFD([{ id: 'x', label: 'X', lengthMm: 3000, qty: 2 }], { ...params, kerfMm: 0 });
    expect(exact.barCount).toBe(1);
    expect(exact.bars[0].offcutMm).toBe(0);
    expect(exact.bars[0].offcutClass).toBe('none');
  });

  it('classifies off-cuts as reusable or scrap by threshold', () => {
    const r = nestFFD(
      [
        { id: 'a', label: 'A', lengthMm: 5000, qty: 1 }, // offcut ≈ 997 -> reusable
        { id: 'b', label: 'B', lengthMm: 5800, qty: 1 }, // offcut ≈ 197 -> scrap
      ],
      params,
    );
    const byUtil = [...r.bars].sort((x, y) => y.utilizedMm - x.utilizedMm);
    expect(byUtil[0].offcutClass).toBe('scrap');
    expect(byUtil[1].offcutClass).toBe('reusable');
    expect(r.reusableCount).toBe(1);
    expect(r.effectiveYield).toBeGreaterThan(r.rawYield);
  });

  it('reports oversized pieces instead of silently dropping them', () => {
    const r = nestFFD([{ id: 'x', label: 'Long', lengthMm: 7000, qty: 1 }], params);
    expect(r.oversized).toHaveLength(1);
    expect(r.barCount).toBe(0);
  });

  it('cuts the emptiest warp beam to order', () => {
    const r = nestFFD([{ id: 'p', label: 'P', lengthMm: 5885, qty: 5 }], {
      stockLengthMm: 24000,
      kerfMm: 150,
      endTrimMm: 600,
      minReusableMm: 1200,
      cutToOrder: true,
    });
    expect(r.barCount).toBe(2);
    const last = r.bars.reduce((a, b) => (b.utilizedMm < a.utilizedMm ? b : a));
    expect(last.offcutMm).toBe(0);
  });
});

describe('engineering formulas', () => {
  it('sheet-metal bend allowance BA = π/180 (R + K T) θ with K = 0.44', () => {
    // R=2, T=1.6, θ=90 -> (π/2) × (2 + 0.704) = 4.2476
    expect(bendAllowance(2, 1.6, 90)).toBeCloseTo(4.2476, 3);
    // BD = 2 (R+T) − BA for 90°
    expect(bendDeduction(2, 1.6, 90)).toBeCloseTo(7.2 - 4.2476, 3);
  });

  it('hollow-section mass uses ρ = 7850 kg/m³', () => {
    // 40×40×2: area = 1600 − 36² = 304 mm²? (40−4)=36 -> 1296 -> 304 mm² -> 2.386 kg/m
    expect(rhsKgPerM(40, 2)).toBeCloseTo(304e-6 * STEEL_DENSITY, 6);
  });

  it('CFT = L(ft) × B(in) × D(in) / 144', () => {
    // 7 ft × 4 in × 3 in / 144 = 0.5833 CFT
    expect(cft(7 * 304.8, 4 * 25.4, 3 * 25.4)).toBeCloseTo(0.5833, 3);
  });

  it('English cotton count: 1 kg of Ne 1 yarn ≈ 1693 m', () => {
    expect(yarnMassKg(1693.4, 1)).toBeCloseTo(1, 2);
    expect(yarnMassKg(10000, 40)).toBeCloseTo(0.14763, 4);
  });

  it('rounds quotes up to shop-friendly figures', () => {
    expect(roundQuote(432)).toBe(435);
    expect(roundQuote(8231)).toBe(8240);
    expect(roundQuote(0)).toBe(0);
  });
});

describe('estimate()', () => {
  const rc = defaultRateCard();

  for (const cluster of CLUSTERS) {
    for (const tid of cluster.templateIds) {
      const t = TEMPLATES.find((x) => x.id === tid)!;
      it(`${cluster.id} / ${tid} produces a finite, internally consistent quote`, () => {
        for (const gradeId of t.gradeIds) {
          const e = estimate({
            template: t,
            cluster,
            rateCard: rc,
            params: {},
            gradeId,
            quantity: 2,
            marginPct: 0.2,
          });
          const q = e.quote;
          for (const n of [q.materialCost, q.consumableCost, q.labourCost, q.directCost, q.breakEven, q.quote, q.floorPrice, e.stockYield, e.scrapLoss]) {
            expect(Number.isFinite(n)).toBe(true);
            expect(n).toBeGreaterThanOrEqual(0);
          }
          expect(q.directCost).toBeCloseTo(q.materialCost + q.consumableCost + q.labourCost, 6);
          expect(q.breakEven).toBeCloseTo(q.directCost * (1 + q.overheadPct), 6);
          expect(q.quote).toBeGreaterThan(q.breakEven);
          expect(q.floorPrice).toBeLessThanOrEqual(q.quote);
          expect(e.stockYield).toBeGreaterThan(0.3);
          expect(e.stockYield).toBeLessThanOrEqual(1.0000001);
          expect(e.build.issues.filter((i) => i.level === 'error')).toHaveLength(0);
          expect(e.leadTimeDays).toBeGreaterThanOrEqual(1);
        }
      });
    }
  }

  it('Q_gross = Q_net × (1 + w) and material = Q_gross × rate', () => {
    const t = TEMPLATES.find((x) => x.id === 'ms-swing-gate')!;
    const e = estimate({ template: t, cluster: CLUSTERS[0], rateCard: rc, params: {}, gradeId: t.defaultGradeId, quantity: 1, marginPct: 0.2 });
    const w = 0.03 + 0.025 + 0.015;
    for (const m of e.quote.materialLines) {
      expect(m.qGross).toBeCloseTo(m.qNet * (1 + w), 9);
      expect(m.amount).toBeCloseTo(m.qGross * m.rate, 9);
    }
    expect(e.quote.wastageTotal).toBeCloseTo(w, 9);
  });

  it('gate: 12 pickets/leaf at 120 mm pitch on a 3000 mm gate', () => {
    const t = TEMPLATES.find((x) => x.id === 'ms-swing-gate')!;
    const e = estimate({ template: t, cluster: CLUSTERS[0], rateCard: rc, params: { pitchMm: 120 }, gradeId: t.defaultGradeId, quantity: 1, marginPct: 0.2 });
    const pickets = e.build.derived.find((d) => d.key === 'pickets')!;
    expect(pickets.value).toBe(24);
  });

  it('default presets raise no warnings (clean first impression)', () => {
    for (const c of CLUSTERS) {
      for (const tid of c.templateIds) {
        const t = TEMPLATES.find((x) => x.id === tid)!;
        const e = estimate({ template: t, cluster: c, rateCard: rc, params: {}, gradeId: t.defaultGradeId, quantity: 1, marginPct: 0.2 });
        expect(e.issues.map((i) => i.message)).toEqual([]);
      }
    }
  });

  it('timber frame stiles carry the +65 mm horn', () => {
    const t = TEMPLATES.find((x) => x.id === 'teak-door-frame')!;
    const e = estimate({ template: t, cluster: CLUSTERS[2], rateCard: rc, params: {}, gradeId: 'teak-plantation', quantity: 1, marginPct: 0.2 });
    const stile = e.build.parts.find((p) => p.id === 'stile')!;
    expect(stile.lengthMm).toBe(2100 + 100 + 65);
  });

  it('textile: warp ends follow EPI × width(in) + selvedge', () => {
    const t = TEMPLATES.find((x) => x.id === 'venkatagiri-saree')!;
    const e = estimate({ template: t, cluster: CLUSTERS[3], rateCard: rc, params: {}, gradeId: 'cotton-80s', quantity: 1, marginPct: 0.2 });
    const ends = e.build.derived.find((d) => d.key === 'ends')!;
    expect(ends.value).toBe(Math.round((80 * 1117) / 25.4) + 24);
    expect(MATERIAL_BY_ID['cotton-80s'].ne).toBe(80);
  });

  it('higher margin raises quote; thumb-rule delta follows sign', () => {
    const a = estimateByIds({ clusterId: CLUSTERS[0].id, templateId: 'ms-swing-gate', rateCard: rc, params: {}, gradeId: 'ms-rhs-yst210', quantity: 1, marginPct: 0.1 })!;
    const b = estimateByIds({ clusterId: CLUSTERS[0].id, templateId: 'ms-swing-gate', rateCard: rc, params: {}, gradeId: 'ms-rhs-yst210', quantity: 1, marginPct: 0.3 })!;
    expect(b.quote.quote).toBeGreaterThan(a.quote.quote);
    // default wastage (7 %) is below the 22 % thumb rule -> engine is cheaper
    expect(a.quote.manual.quoteDelta).toBeGreaterThan(0);
  });

  it('sanitises garbage parameters instead of producing NaN', () => {
    const t = TEMPLATES.find((x) => x.id === 'ms-swing-gate')!;
    const p = sanitizeParams(t, { widthMm: NaN, heightMm: -5, tubeMm: 41, pitchMm: 1e9, midRails: 1.6 });
    expect(p.widthMm).toBe(3000);
    expect(p.heightMm).toBe(1200);
    expect([32, 40]).toContain(p.tubeMm);
    expect(p.pitchMm).toBe(250);
    expect(p.midRails).toBe(2);
  });

  it('flags nested consumption above the wastage allowance', () => {
    const lean = defaultRateCard();
    for (const k of Object.keys(lean.wastage.steel)) lean.wastage.steel[k] = 0;
    const t = TEMPLATES.find((x) => x.id === 'ms-swing-gate')!;
    const e = estimate({ template: t, cluster: CLUSTERS[0], rateCard: lean, params: {}, gradeId: t.defaultGradeId, quantity: 1, marginPct: 0.2 });
    expect(e.issues.some((i) => i.message.includes('wastage allowance'))).toBe(true);
  });
});
