/**
 * Handloom / Kalamkari builder (English cotton count, Ne).
 *
 *   warp ends   = round(EPI × width_in) + 2 × selvedge ends
 *   weft picks  = round(PPI × length_in)
 *   yarn mass   W[kg] = L[m] × 0.5905 / (Ne × 1000)
 *   zari mass   W[kg] = L[m] × tex / 1e6   (tex = g per 1000 m)
 */
import { COTTON_COUNT_CONST, LABOUR_NORMS, MATERIAL_BY_ID, MM_PER_IN } from '../../data/presets';
import type { BuildResult, Issue, ParamValues, ProductTemplate } from '../../types/workshop';
import { BuildContext, emptyView, mm, pv, round1, round2 } from './common';

/** Yarn mass (kg) for `lengthM` metres of English-count `ne` yarn. */
export function yarnMassKg(lengthM: number, ne: number): number {
  return (lengthM * COTTON_COUNT_CONST) / (ne * 1000);
}

export function buildTextile(t: ProductTemplate, p: ParamValues, ctx: BuildContext): BuildResult {
  const N = LABOUR_NORMS.textile;
  const W = pv(t, p, 'widthMm');
  const L = pv(t, p, 'lengthMm');
  const epi = Math.round(pv(t, p, 'epi'));
  const ppi = Math.round(pv(t, p, 'ppi'));
  const border = p.borderMm ?? 0;
  const zariPpi = Math.round(p.zariPpi ?? 0);
  const selv = Math.round(p.selvedgeEnds ?? t.config.selvedgeEnds ?? 8);
  const coverage = Math.round(p.coverage ?? 0);
  const technique = Math.round(p.technique ?? 1);
  const warpTakeUp = t.config.warpTakeUp ?? 0.06;
  const weftTakeUp = t.config.weftTakeUp ?? 0.04;
  const tex = t.config.zariTex ?? 22;
  const ne = MATERIAL_BY_ID[ctx.gradeId]?.ne ?? 40;
  const issues: Issue[] = [];

  const widthIn = W / MM_PER_IN;
  const lengthIn = L / MM_PER_IN;
  const ends = Math.round(epi * widthIn) + 2 * selv;
  const picks = Math.round(ppi * lengthIn);

  const warpLenPieceM = (L / 1000) * (1 + warpTakeUp);
  const warpYarnM = ends * warpLenPieceM;
  const warpKgPerM = (ends * COTTON_COUNT_CONST) / (ne * 1000); // kg per metre of warp length
  const warpKg = warpYarnM * COTTON_COUNT_CONST / (ne * 1000);

  const weftPerPickM = (W / 1000) * (1 + weftTakeUp);
  const weftYarnM = picks * weftPerPickM;
  const weftKg = yarnMassKg(weftYarnM, ne);

  const borderTotal = Math.min(2 * border, W * 0.5);
  const zariPicks = border > 0 ? Math.round(zariPpi * lengthIn) : 0;
  const zariM = zariPicks * (borderTotal / 1000) * (1 + weftTakeUp);
  const zariKg = (zariM * tex) / 1e6;
  if (zariPpi > 0 && border <= 0) {
    issues.push({ level: 'warn', message: 'Zari picks are set but the border width is 0 mm — no zari will be woven.' });
  }
  if (2 * border > W * 0.5) issues.push({ level: 'warn', message: 'Borders limited to 50 % of the fabric width.' });
  if (ppi < epi * 0.5) issues.push({ level: 'info', message: 'PPI is far below EPI — expect a warp-faced, ribbed cloth.' });

  const area = (W * L) / 1e6;
  const printM2 = (area * coverage) / 100;
  const printHours = printM2 * (N.printHoursPerM2[technique] ?? N.printHoursPerM2[1]);
  const weaveHours = picks / N.picksPerHour + zariPicks / N.zariPicksPerHour;

  /* Drawing */
  const view = emptyView('layout', 'FABRIC LAYOUT (WARP →)');
  view.rects.push({ kind: 'cloth', x: 0, y: 0, w: L, h: W });
  if (zariPicks > 0 || (border > 0 && zariPpi > 0)) {
    view.rects.push({ kind: 'zari', x: 0, y: 0, w: L, h: borderTotal / 2 });
    view.rects.push({ kind: 'zari', x: 0, y: W - borderTotal / 2, w: L, h: borderTotal / 2 });
  }
  if (coverage > 0) {
    const dl = (L * coverage) / 100;
    view.rects.push({ kind: 'panel', x: (L - dl) / 2, y: W * 0.12 + borderTotal / 2, w: dl, h: W * 0.76 - borderTotal, label: `${technique === 2 ? 'KALAM' : 'BLOCK'} ${coverage}%` });
  }
  const strands = 12;
  for (let i = 1; i < strands; i++) {
    const y = (W * i) / strands;
    view.lines.push({ kind: 'weave', x1: 0, y1: y, x2: L, y2: y });
  }
  view.dims = [
    { a: [0, W], b: [L, W], side: 'bottom', level: 0, text: `${mm(L)} finished`, emphasis: true },
    { a: [0, 0], b: [0, W], side: 'left', level: 0, text: mm(W), emphasis: true },
  ];
  if (zariPicks > 0) view.dims.push({ a: [L, 0], b: [L, borderTotal / 2], side: 'right', level: 0, text: mm(border) });
  const ticks: number[] = [];
  for (let k = 0; k <= 6 && k * MM_PER_IN <= L; k++) ticks.push(k * MM_PER_IN);
  view.pitch = { y: 0, xs: ticks, label: `1 in = ${ppi} PICKS` };
  view.notes = [
    `WARP ${ends} ENDS @ ${epi} EPI · WEFT ${picks} PICKS @ ${ppi} PPI`,
    ...(zariPicks > 0 ? [`ZARI BORDER ${mm(border)} mm EACH SIDE · ${zariPpi} ZARI PICKS/IN`] : []),
    `Ne ${ne} · WARP TAKE-UP ${Math.round(warpTakeUp * 100)}% · WEFT TAKE-UP ${Math.round(weftTakeUp * 100)}%`,
  ];

  const lumps: BuildResult['lumps'] = [
    { id: 'weft', label: `Weft yarn Ne ${ne}`, spec: `${picks} picks`, materialId: ctx.gradeId, unit: 'kg', qtyPerUnit: weftKg },
  ];
  if (zariKg > 0) {
    lumps.push({ id: 'zari', label: 'Zari thread', spec: `${zariPicks} picks · ${tex} tex`, materialId: 'zari-metallic', unit: 'kg', qtyPerUnit: zariKg });
  }

  const labour: BuildResult['labour'] = [
    { id: 'warp', label: { en: 'Warp prep (winding, sizing, drawing-in)', te: 'వార్ప్ సిద్ధం (వైండింగ్, సైజింగ్)' }, minutesPerUnit: ends * N.warpPrepMinPerEnd, minutesPerJob: 0 },
    { id: 'weave', label: { en: 'Weaving (ground + extra-weft)', te: 'నేత (గ్రౌండ్ + ఎక్స్ట్రా వెఫ్ట్)' }, minutesPerUnit: weaveHours * 60, minutesPerJob: 0 },
  ];
  if (printHours > 0) {
    labour.push({ id: 'print', label: { en: technique === 2 ? 'Kalam drawing & dyeing' : 'Block printing & dyeing', te: technique === 2 ? 'కలం గీత & రంగులు' : 'బ్లాక్ ప్రింట్ & రంగులు' }, minutesPerUnit: printHours * 60, minutesPerJob: 0 });
  }
  labour.push(
    { id: 'finish', label: { en: 'Washing & finishing', te: 'ఉతకడం & ఫినిషింగ్' }, minutesPerUnit: (L / 1000) * N.finishMinPerMetre, minutesPerJob: 0 },
    { id: 'setup', label: { en: 'Loom setup', te: 'మగ్గం సెటప్' }, minutesPerUnit: 0, minutesPerJob: N.setupMin },
  );

  return {
    groups: [
      { id: 'warp', label: `Warp ${ends} ends Ne ${ne}`, spec: `${ends} ends · Ne ${ne}`, stockClass: 'warp', materialId: ctx.gradeId, unit: 'kg', unitPerMetre: warpKgPerM },
    ],
    parts: [{ id: 'piece', label: `Warp length / piece`, groupId: 'warp', lengthMm: L * (1 + warpTakeUp), qty: 1 }],
    lumps,
    drivers: { kgYarn: warpKg + weftKg, finishedMetres: L / 1000, printM2, pieces: 1 },
    labour,
    derived: [
      { key: 'ends', label: { en: 'Warp ends', te: 'వార్ప్ ఎండ్స్' }, value: ends, unit: 'ends', decimals: 0 },
      { key: 'picks', label: { en: 'Weft picks', te: 'వెఫ్ట్ పిక్స్' }, value: picks, unit: 'picks', decimals: 0 },
      { key: 'warpKg', label: { en: 'Warp yarn', te: 'వార్ప్ నూలు' }, value: round2(warpKg * 1000), unit: 'g' },
      { key: 'weftKg', label: { en: 'Weft yarn', te: 'వెఫ్ట్ నూలు' }, value: round2(weftKg * 1000), unit: 'g' },
      { key: 'zari', label: { en: 'Zari', te: 'జరీ' }, value: round1(zariKg * 1000), unit: 'g' },
      { key: 'hours', label: { en: 'Weaving time', te: 'నేత సమయం' }, value: round1(weaveHours), unit: 'h' },
    ],
    geometry: { views: [view], overall: `${mm(L)} × ${mm(W)} mm` },
    issues,
  };
}
