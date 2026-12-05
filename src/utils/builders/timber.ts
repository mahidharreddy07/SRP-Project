/**
 * Teak & sal joinery builders (IS 1003 / CFT).
 *  - timber-frame   : door & window frames (stiles with +65 mm horns, head, sill, mullions, transoms)
 *  - timber-shutter : stile-and-rail panelled shutter
 *
 * All sections are NOMINAL (as bought by the CFT); planer dressing is carried by the
 * wastage factors in the rate card.
 */
import { CFT_PER_M3, HORN_MM, LABOUR_NORMS, MM_PER_FT, MM_PER_IN, PLANER_LOSS_MM, SQFT_PER_M2, TENON_MM } from '../../data/presets';
import type { BuildResult, DimSpec, DrawRect, Issue, ParamValues, PartSpec, ProductTemplate, StockGroup } from '../../types/workshop';
import { BuildContext, emptyView, mm, pv, round1, round2 } from './common';

/** Timber volume in cubic feet from mm dimensions: L(ft) × B(in) × D(in) / 144. */
export function cft(lengthMm: number, widthMm: number, thicknessMm: number): number {
  return ((lengthMm / MM_PER_FT) * (widthMm / MM_PER_IN) * (thicknessMm / MM_PER_IN)) / 144;
}

/** CFT per running metre of a given nominal section. */
export function cftPerMetre(widthMm: number, thicknessMm: number): number {
  return (widthMm / 1000) * (thicknessMm / 1000) * CFT_PER_M3;
}

function section(id: string, label: string, w: number, t: number, materialId: string): StockGroup {
  return { id, label, spec: `${mm(w)}×${mm(t)} mm nominal`, stockClass: 'timber', materialId, unit: 'CFT', unitPerMetre: cftPerMetre(w, t) };
}

/* ------------------------------------------------------------------ */
/* Frame                                                                */
/* ------------------------------------------------------------------ */

export function buildTimberFrame(t: ProductTemplate, p: ParamValues, ctx: BuildContext): BuildResult {
  const N = LABOUR_NORMS.timber;
  const W = pv(t, p, 'openingW');
  const H = pv(t, p, 'openingH');
  const sw = pv(t, p, 'secW');
  const st = pv(t, p, 'secT');
  const mull = Math.round(p.mullions ?? 0);
  const trans = Math.round(p.transoms ?? 0);
  const horns = t.config.hornsPerStile ?? 1;
  const sill = (t.config.hasSill ?? 0) === 1;
  const issues: Issue[] = [];

  const stileFinished = H + sw + (sill ? sw : 0);
  const stileCut = stileFinished + horns * HORN_MM;
  const railCut = W + 2 * TENON_MM;
  const mullCut = H + 2 * TENON_MM;

  const parts: PartSpec[] = [
    { id: 'stile', label: `Stile (incl. ${horns}×${HORN_MM} horn)`, groupId: 'sec', lengthMm: stileCut, qty: 2 },
    { id: 'head', label: 'Head rail (incl. tenons)', groupId: 'sec', lengthMm: railCut, qty: 1 },
  ];
  if (sill) parts.push({ id: 'sill', label: 'Sill rail (incl. tenons)', groupId: 'sec', lengthMm: railCut, qty: 1 });
  if (mull > 0) parts.push({ id: 'mullion', label: 'Mullion (incl. tenons)', groupId: 'sec', lengthMm: mullCut, qty: mull });
  if (trans > 0) parts.push({ id: 'transom', label: 'Transom (incl. tenons)', groupId: 'sec', lengthMm: railCut, qty: trans });

  const pieces = parts.reduce((s, x) => s + x.qty, 0);
  const joints = 2 + (sill ? 2 : 0) + 2 * mull + 2 * trans + mull * trans;
  const totalLenMm = parts.reduce((s, x) => s + x.lengthMm * x.qty, 0);
  const netCft = (totalLenMm / 1000) * cftPerMetre(sw, st);
  const polishSqft = ((totalLenMm * 2 * (sw + st)) / 1e6) * SQFT_PER_M2;

  /* Elevation */
  const view = emptyView('elevation', 'FRONT ELEVATION');
  const totalW = W + 2 * sw;
  const rects: DrawRect[] = [];
  const sx = [0, sw + W];
  for (const x of sx) {
    rects.push({ kind: 'horn', x, y: -HORN_MM, w: sw, h: HORN_MM });
    if (horns > 1) rects.push({ kind: 'horn', x, y: stileFinished, w: sw, h: HORN_MM });
    rects.push({ kind: 'member', x, y: 0, w: sw, h: stileFinished });
  }
  rects.push({ kind: 'member', x: sw, y: 0, w: W, h: sw });
  if (sill) rects.push({ kind: 'member', x: sw, y: sw + H, w: W, h: sw });
  for (let i = 1; i <= mull; i++) {
    const xc = sw + (i * W) / (mull + 1);
    rects.push({ kind: 'member', x: xc - sw / 2, y: sw, w: sw, h: H });
  }
  for (let j = 1; j <= trans; j++) {
    const yc = sw + (j * H) / (trans + 1);
    rects.push({ kind: 'member', x: sw, y: yc - sw / 2, w: W, h: sw });
  }
  view.rects = rects;

  const bottomY = stileFinished + (horns > 1 ? HORN_MM : 0);
  const dims: DimSpec[] = [
    { a: [sw, bottomY], b: [sw + W, bottomY], side: 'bottom', level: 0, text: `${mm(W)} clear`, emphasis: true },
    { a: [0, bottomY], b: [totalW, bottomY], side: 'bottom', level: 1, text: `${mm(totalW)} o/a` },
    { a: [0, sw], b: [0, sw + H], side: 'left', level: 0, text: `${mm(H)} clear`, emphasis: true },
    { a: [0, 0], b: [0, stileFinished], side: 'left', level: 1, text: `${mm(stileFinished)} frame` },
    { a: [totalW, -HORN_MM], b: [totalW, 0], side: 'right', level: 0, text: `horn ${HORN_MM}` },
    { a: [totalW, -HORN_MM], b: [totalW, stileFinished + (horns > 1 ? HORN_MM : 0)], side: 'right', level: 1, text: `stile cut ${mm(stileCut)}` },
  ];
  if (mull > 0) {
    const bay = (W - mull * sw) / (mull + 1);
    dims.push({ a: [sw, sw], b: [sw + bay, sw], side: 'top', level: 0, text: `bay ${mm(bay)}` });
  }
  view.dims = dims;
  view.notes = [
    `SECTION ${mm(sw)}×${mm(st)} NOMINAL · ${horns} HORN${horns > 1 ? 'S' : ''}/STILE`,
    `${pieces} PIECES · ${joints} MORTISE & TENON JOINTS`,
  ];

  /* Section */
  const sec = emptyView('section', 'SECTION A–A (NOMINAL vs DRESSED)');
  const fin = PLANER_LOSS_MM / 2;
  sec.rects = [
    { kind: 'section', x: 0, y: 0, w: sw, h: st },
    { kind: 'finished', x: fin, y: fin, w: sw - PLANER_LOSS_MM, h: st - PLANER_LOSS_MM },
  ];
  sec.dims = [
    { a: [0, st], b: [sw, st], side: 'bottom', level: 0, text: mm(sw) },
    { a: [0, 0], b: [0, st], side: 'left', level: 0, text: mm(st) },
  ];
  sec.notes = [`DRESSED ≈ ${mm(sw - PLANER_LOSS_MM)}×${mm(st - PLANER_LOSS_MM)} (−${PLANER_LOSS_MM} mm planer)`];
  sec.maxHeightPx = 230;

  return {
    groups: [section('sec', `Frame section ${mm(sw)}×${mm(st)}`, sw, st, ctx.gradeId)],
    parts,
    lumps: [],
    drivers: { cuts: pieces, joinery: joints, polishSqft, hardwareSets: t.config.hardwareSets ?? 1 },
    labour: timberLabour(N, pieces, joints, netCft, polishSqft),
    derived: [
      { key: 'stile', label: { en: 'Stile cut length', te: 'స్టైల్ కట్ పొడవు' }, value: Math.round(stileCut), unit: 'mm' },
      { key: 'rail', label: { en: 'Rail cut length', te: 'రైల్ కట్ పొడవు' }, value: Math.round(railCut), unit: 'mm' },
      { key: 'dressed', label: { en: 'Dressed section', te: 'రంద తర్వాత సెక్షన్' }, value: `${mm(sw - PLANER_LOSS_MM)}×${mm(st - PLANER_LOSS_MM)}`, unit: 'mm' },
      { key: 'joints', label: { en: 'Tenon joints', te: 'టెనన్ జాయింట్లు' }, value: joints, unit: 'nos', decimals: 0 },
      { key: 'cft', label: { en: 'Net volume / unit', te: 'నికర ఘనపరిమాణం / యూనిట్' }, value: round2(netCft), unit: 'CFT' },
    ],
    geometry: { views: [view, sec], overall: `${mm(totalW)} × ${mm(stileFinished)} mm` },
    issues,
  };
}

/* ------------------------------------------------------------------ */
/* Panelled shutter                                                     */
/* ------------------------------------------------------------------ */

export function buildTimberShutter(t: ProductTemplate, p: ParamValues, ctx: BuildContext): BuildResult {
  const N = LABOUR_NORMS.timber;
  const W = pv(t, p, 'widthMm');
  const H = pv(t, p, 'heightMm');
  const th = pv(t, p, 'thickMm');
  const sw = pv(t, p, 'stileMm');
  const bot = pv(t, p, 'bottomRailMm');
  const cols = Math.round(pv(t, p, 'panelCols'));
  const boardW = t.config.boardWidthMm ?? 150;
  const panelTh = t.config.panelThickMm ?? 18;
  const groove = t.config.grooveMm ?? 12;
  const issues: Issue[] = [];

  const lock = Math.round((sw * 1.5) / 5) * 5;
  const clearW = W - 2 * sw;
  const zoneH = H - sw - lock - bot;
  const upH = Math.round(zoneH * 0.55);
  const loH = zoneH - upH;
  const panelW = (clearW - (cols - 1) * sw) / cols;
  if (zoneH < 300 || panelW < 100) issues.push({ level: 'error', message: 'Panel zone is too small — reduce rail/stile widths.' });

  const railCut = clearW + 2 * TENON_MM;
  const boardsPerPanel = Math.max(1, Math.ceil((panelW + 2 * groove) / boardW));
  const panelBoardsUp = boardsPerPanel * cols;
  const panelBoardsLo = boardsPerPanel * cols;

  const parts: PartSpec[] = [
    { id: 'stile', label: 'Stile', groupId: 'stile', lengthMm: H, qty: 2 },
    { id: 'top', label: 'Top rail (incl. tenons)', groupId: 'stile', lengthMm: railCut, qty: 1 },
    { id: 'lock', label: 'Lock rail (incl. tenons)', groupId: 'lock', lengthMm: railCut, qty: 1 },
    { id: 'bottom', label: 'Bottom rail (incl. tenons)', groupId: 'bottom', lengthMm: railCut, qty: 1 },
    { id: 'board-up', label: 'Upper panel board', groupId: 'board', lengthMm: upH + 2 * groove, qty: panelBoardsUp },
    { id: 'board-lo', label: 'Lower panel board', groupId: 'board', lengthMm: loH + 2 * groove, qty: panelBoardsLo },
  ];
  if (cols > 1) {
    parts.push({ id: 'muntin-up', label: 'Upper muntin', groupId: 'stile', lengthMm: upH + 2 * TENON_MM, qty: 1 });
    parts.push({ id: 'muntin-lo', label: 'Lower muntin', groupId: 'stile', lengthMm: loH + 2 * TENON_MM, qty: 1 });
  }
  const pieces = parts.reduce((s, x) => s + x.qty, 0);
  const frameJoints = 6 + (cols > 1 ? 4 : 0);
  const edgeJoints = (boardsPerPanel - 1) * cols * 2;
  const joints = frameJoints + edgeJoints;

  const groups: StockGroup[] = [
    section('stile', `Stile / top rail ${mm(sw)}×${mm(th)}`, sw, th, ctx.gradeId),
    section('lock', `Lock rail ${mm(lock)}×${mm(th)}`, lock, th, ctx.gradeId),
    section('bottom', `Bottom rail ${mm(bot)}×${mm(th)}`, bot, th, ctx.gradeId),
    section('board', `Panel board ${boardW}×${panelTh}`, boardW, panelTh, ctx.gradeId),
  ];
  const netCft = parts.reduce((s, x) => {
    const g = groups.find((gg) => gg.id === x.groupId)!;
    return s + ((x.lengthMm * x.qty) / 1000) * g.unitPerMetre;
  }, 0);
  const polishSqft = ((2 * W * H) / 1e6) * SQFT_PER_M2 * 1.1;

  /* Elevation */
  const view = emptyView('elevation', 'FRONT ELEVATION');
  const yLock = sw + upH;
  const yBot = H - bot;
  const rects: DrawRect[] = [];
  for (let r = 0; r < 2; r++) {
    const y = r === 0 ? sw : yLock + lock;
    const h = r === 0 ? upH : loH;
    for (let c = 0; c < cols; c++) {
      rects.push({ kind: 'panel', x: sw + c * (panelW + sw), y, w: panelW, h });
    }
    for (let c = 1; c < cols; c++) rects.push({ kind: 'member', x: sw + c * panelW + (c - 1) * sw, y, w: sw, h });
  }
  rects.push({ kind: 'member', x: 0, y: 0, w: sw, h: H });
  rects.push({ kind: 'member', x: W - sw, y: 0, w: sw, h: H });
  rects.push({ kind: 'member', x: sw, y: 0, w: clearW, h: sw });
  rects.push({ kind: 'member', x: sw, y: yLock, w: clearW, h: lock });
  rects.push({ kind: 'member', x: sw, y: yBot, w: clearW, h: bot });
  view.rects = rects;
  view.dims = [
    { a: [0, H], b: [W, H], side: 'bottom', level: 1, text: mm(W), emphasis: true },
    { a: [0, H], b: [sw, H], side: 'bottom', level: 0, text: `stile ${mm(sw)}` },
    { a: [0, 0], b: [0, H], side: 'left', level: 0, text: mm(H), emphasis: true },
    { a: [W, 0], b: [W, sw], side: 'right', level: 0, text: `top ${mm(sw)}` },
    { a: [W, sw], b: [W, yLock], side: 'right', level: 0, text: `panel ${mm(upH)}` },
    { a: [W, yLock], b: [W, yLock + lock], side: 'right', level: 0, text: `lock ${mm(lock)}` },
    { a: [W, yLock + lock], b: [W, yBot], side: 'right', level: 0, text: `panel ${mm(loH)}` },
    { a: [W, yBot], b: [W, H], side: 'right', level: 0, text: `bottom ${mm(bot)}` },
  ];
  view.notes = [`${cols * 2} PANELS · ${boardsPerPanel} BOARD${boardsPerPanel > 1 ? 'S' : ''}/PANEL (${boardW}×${panelTh})`, `${pieces} PIECES · ${joints} JOINTS`];

  const sec = emptyView('section', 'SECTION A–A (STILE)');
  sec.rects = [
    { kind: 'section', x: 0, y: 0, w: sw, h: th },
    { kind: 'finished', x: PLANER_LOSS_MM / 2, y: PLANER_LOSS_MM / 2, w: sw - PLANER_LOSS_MM, h: th - PLANER_LOSS_MM },
  ];
  sec.dims = [
    { a: [0, th], b: [sw, th], side: 'bottom', level: 0, text: mm(sw) },
    { a: [0, 0], b: [0, th], side: 'left', level: 0, text: mm(th) },
  ];
  sec.maxHeightPx = 230;
  sec.notes = [`PANEL ${panelTh} mm · GROOVE ${groove} mm`];

  return {
    groups,
    parts,
    lumps: [],
    drivers: { cuts: pieces, joinery: joints, polishSqft, hardwareSets: t.config.hardwareSets ?? 2 },
    labour: timberLabour(N, pieces, joints, netCft, polishSqft),
    derived: [
      { key: 'lock', label: { en: 'Lock rail width', te: 'లాక్ రైల్ వెడల్పు' }, value: lock, unit: 'mm' },
      { key: 'panelW', label: { en: 'Panel width', te: 'ప్యానెల్ వెడల్పు' }, value: round1(panelW), unit: 'mm' },
      { key: 'panels', label: { en: 'Panels', te: 'ప్యానెల్స్' }, value: cols * 2, unit: 'nos', decimals: 0 },
      { key: 'joints', label: { en: 'Joints', te: 'జాయింట్లు' }, value: joints, unit: 'nos', decimals: 0 },
      { key: 'cft', label: { en: 'Net volume / unit', te: 'నికర ఘనపరిమాణం / యూనిట్' }, value: round2(netCft), unit: 'CFT' },
    ],
    geometry: { views: [view, sec], overall: `${mm(W)} × ${mm(H)} × ${mm(th)} mm` },
    issues,
  };
}

function timberLabour(N: typeof LABOUR_NORMS.timber, pieces: number, joints: number, netCft: number, polishSqft: number) {
  return [
    { id: 'plane', label: { en: 'Sawing & planing', te: 'రంపం & రంద' }, minutesPerUnit: pieces * N.cutMin + netCft * N.planeMinPerCft, minutesPerJob: 0 },
    { id: 'joint', label: { en: 'Mortise & tenon joinery', te: 'మోర్టైజ్ & టెనన్ జాయినరీ' }, minutesPerUnit: joints * N.jointMin, minutesPerJob: 0 },
    { id: 'assemble', label: { en: 'Assembly & clamping', te: 'అసెంబ్లీ & క్లాంపింగ్' }, minutesPerUnit: N.assembleMin, minutesPerJob: 0 },
    { id: 'polish', label: { en: 'Sanding & polishing', te: 'సాండింగ్ & పాలిష్' }, minutesPerUnit: polishSqft * N.polishMinPerSqft, minutesPerJob: 0 },
    { id: 'setup', label: { en: 'Marking-out & setup', te: 'మార్కింగ్ & సెటప్' }, minutesPerUnit: 0, minutesPerJob: N.setupMin },
  ];
}
