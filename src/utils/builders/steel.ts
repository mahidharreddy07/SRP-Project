/**
 * MS structural & sheet-metal builders.
 *  - steel-leaf    : hollow-section frame + square-bar pickets (gates, grills)
 *  - steel-channel : press-brake U-channel with bend-allowance flat blank
 */
import { BEND_ANGLE_DEG, K_FACTOR, LABOUR_NORMS, STEEL_DENSITY } from '../../data/presets';
import type { BuildResult, DimSpec, DrawRect, Issue, ParamValues, PartSpec, ProductTemplate } from '../../types/workshop';
import { BuildContext, emptyView, mm, pv, round1, round2 } from './common';

/** Mass per metre (kg/m) of a square hollow section, ignoring corner radii. */
export function rhsKgPerM(sizeMm: number, wallMm: number): number {
  const inner = sizeMm - 2 * wallMm;
  const area = sizeMm * sizeMm - inner * inner; // mm²
  return (area * 1e-6) * STEEL_DENSITY;
}

/** Mass per metre (kg/m) of a solid square bar. */
export function squareBarKgPerM(sizeMm: number): number {
  return sizeMm * sizeMm * 1e-6 * STEEL_DENSITY;
}

/**
 * Sheet-metal bend allowance (mm): BA = π/180 · (R + K·T) · θ   (θ in degrees)
 */
export function bendAllowance(radiusMm: number, thicknessMm: number, angleDeg: number, k = K_FACTOR): number {
  return (Math.PI / 180) * (radiusMm + k * thicknessMm) * angleDeg;
}

/** Outside setback OSSB = (R + T)·tan(θ/2). */
export function outsideSetback(radiusMm: number, thicknessMm: number, angleDeg: number): number {
  return (radiusMm + thicknessMm) * Math.tan((angleDeg * Math.PI) / 360);
}

/** Bend deduction BD = 2·OSSB − BA. */
export function bendDeduction(radiusMm: number, thicknessMm: number, angleDeg: number, k = K_FACTOR): number {
  return 2 * outsideSetback(radiusMm, thicknessMm, angleDeg) - bendAllowance(radiusMm, thicknessMm, angleDeg, k);
}

/* ------------------------------------------------------------------ */
/* Leaf (gate / grill)                                                  */
/* ------------------------------------------------------------------ */

export function buildSteelLeaf(t: ProductTemplate, p: ParamValues, ctx: BuildContext): BuildResult {
  const N = LABOUR_NORMS.steel;
  const W = pv(t, p, 'widthMm');
  const H = pv(t, p, 'heightMm');
  const tube = pv(t, p, 'tubeMm');
  const wall = Math.min(pv(t, p, 'wallMm'), tube / 2 - 0.5);
  const bar = pv(t, p, 'barMm');
  const pitch = pv(t, p, 'pitchMm');
  const rails = Math.round(pv(t, p, 'midRails'));
  const leaves = t.config.leaves ?? 1;
  const gap = t.config.gapMm ?? 0;
  const issues: Issue[] = [];

  const leafW = (W - (leaves - 1) * gap) / leaves;
  const clearW = leafW - 2 * tube;
  const clearH = H - 2 * tube;

  let n = 1;
  let margin = 0;
  if (clearW <= bar) {
    issues.push({ level: 'error', message: 'Leaf is too narrow for the selected tube and bar size.' });
  } else {
    n = Math.floor((clearW - bar) / pitch) + 1;
    margin = (clearW - bar - (n - 1) * pitch) / 2;
  }
  const gapBetween = pitch - bar;
  if (gapBetween > 100) {
    issues.push({
      level: 'warn',
      message: `Clear gap between pickets is ${mm(gapBetween)} mm — above the 100 mm child-safety guideline.`,
    });
  }
  if (gapBetween < 20) {
    issues.push({ level: 'warn', message: 'Pitch leaves almost no gap between pickets; check bar size and pitch.' });
  }
  if (p.wallMm !== undefined && wall < p.wallMm) {
    issues.push({ level: 'warn', message: 'Wall thickness was limited to fit inside the selected tube.' });
  }

  const tubeKg = rhsKgPerM(tube, wall);
  const barKg = squareBarKgPerM(bar);
  const railLen = Math.max(0, leafW - 2 * tube);

  const parts: PartSpec[] = [
    { id: 'frame-v', label: `Frame vertical ${tube}×${tube}`, groupId: 'tube', lengthMm: H, qty: 2 * leaves },
    { id: 'frame-h', label: `Frame top/bottom ${tube}×${tube}`, groupId: 'tube', lengthMm: railLen, qty: 2 * leaves },
  ];
  if (rails > 0) {
    parts.push({ id: 'mid-rail', label: `Mid rail ${tube}×${tube}`, groupId: 'tube', lengthMm: railLen, qty: rails * leaves });
  }
  parts.push({ id: 'picket', label: `Picket ${bar}□`, groupId: 'bar', lengthMm: Math.max(0, clearH), qty: n * leaves });

  const joints = leaves * (4 + 2 * n + 2 * rails + n * rails);
  const pieces = parts.reduce((s, x) => s + x.qty, 0);
  const tubeMetres = (parts.filter((x) => x.groupId === 'tube').reduce((s, x) => s + x.lengthMm * x.qty, 0)) / 1000;
  const barMetres = (parts.filter((x) => x.groupId === 'bar').reduce((s, x) => s + x.lengthMm * x.qty, 0)) / 1000;
  const paintM2 = (tubeMetres * 4 * tube + barMetres * 4 * bar) / 1000;
  const netKg = tubeMetres * tubeKg + barMetres * barKg;

  /* ---------------- Elevation ---------------- */
  const view = emptyView('elevation', 'FRONT ELEVATION');
  const rects: DrawRect[] = [];
  const pitchXs: number[] = [];
  for (let l = 0; l < leaves; l++) {
    const x0 = l * (leafW + gap);
    for (let j = 0; j < n; j++) {
      const xc = x0 + tube + margin + bar / 2 + j * pitch;
      if (l === 0) pitchXs.push(xc);
      rects.push({ kind: 'bar', x: xc - bar / 2, y: tube, w: bar, h: Math.max(0, clearH) });
    }
    rects.push({ kind: 'member', x: x0, y: 0, w: tube, h: H });
    rects.push({ kind: 'member', x: x0 + leafW - tube, y: 0, w: tube, h: H });
    rects.push({ kind: 'member', x: x0 + tube, y: 0, w: railLen, h: tube });
    rects.push({ kind: 'member', x: x0 + tube, y: H - tube, w: railLen, h: tube });
    for (let r = 1; r <= rails; r++) {
      const yc = (H * r) / (rails + 1);
      rects.push({ kind: 'member', x: x0 + tube, y: yc - tube / 2, w: railLen, h: tube });
    }
  }
  view.rects = rects;

  const dims: DimSpec[] = [];
  for (let l = 0; l < leaves; l++) {
    const x0 = l * (leafW + gap);
    dims.push({ a: [x0, H], b: [x0 + leafW, H], side: 'bottom', level: 0, text: mm(leafW) });
  }
  dims.push({ a: [0, H], b: [W, H], side: 'bottom', level: leaves > 1 ? 1 : 0, text: mm(W), emphasis: true });
  dims.push({ a: [0, 0], b: [0, H], side: 'left', level: 0, text: mm(H), emphasis: true });
  if (rails > 0) {
    const span = H / (rails + 1);
    dims.push({ a: [W, 0], b: [W, span], side: 'right', level: 0, text: `${mm(span)} ×${rails + 1}` });
  }
  if (pitchXs.length >= 2) {
    dims.push({ a: [pitchXs[0], 0], b: [pitchXs[1], 0], side: 'top', level: 0, text: `P ${mm(pitch)}` });
    dims.push({
      a: [pitchXs[0], 0],
      b: [pitchXs[pitchXs.length - 1], 0],
      side: 'top',
      level: 1,
      text: `${n - 1} × ${mm(pitch)} = ${mm((n - 1) * pitch)}`,
    });
    view.pitch = { y: 0, xs: pitchXs, label: `${n} PICKETS @ ${mm(pitch)} c/c` };
  }
  view.dims = dims;
  view.notes = [
    `${leaves} ${leaves > 1 ? 'LEAVES' : 'LEAF'} · ${n} PICKETS/LEAF · ${rails} ${rails === 1 ? 'RAIL' : 'RAILS'}`,
    `FRAME ${tube}×${tube}×${round1(wall)} RHS · BAR ${bar}□`,
  ];

  /* ---------------- Section ---------------- */
  const sec = emptyView('section', 'SECTION A–A (MEMBERS)');
  const inner = tube - 2 * wall;
  sec.rects = [
    { kind: 'section', x: 0, y: 0, w: tube, h: tube },
    { kind: 'hole', x: wall, y: wall, w: inner, h: inner },
    { kind: 'section', x: tube * 1.6, y: (tube - bar) / 2, w: bar, h: bar },
  ];
  sec.dims = [
    { a: [0, tube], b: [tube, tube], side: 'bottom', level: 0, text: mm(tube) },
    { a: [0, 0], b: [0, tube], side: 'left', level: 0, text: mm(tube) },
    { a: [0, 0], b: [wall, 0], side: 'top', level: 0, text: `t ${round1(wall)}` },
    { a: [tube * 1.6, (tube + bar) / 2], b: [tube * 1.6 + bar, (tube + bar) / 2], side: 'bottom', level: 1, text: `${bar}□` },
  ];
  sec.maxHeightPx = 250;
  sec.notes = [`RHS ${tube}×${tube}×${round1(wall)} · ${round2(tubeKg)} kg/m`, `BAR ${bar}□ · ${round2(barKg)} kg/m`];

  return {
    groups: [
      { id: 'tube', label: `RHS ${tube}×${tube}×${round1(wall)}`, spec: `${tube}×${tube}×${round1(wall)} mm hollow section`, stockClass: 'steel-section', materialId: ctx.gradeId, unit: 'kg', unitPerMetre: tubeKg },
      { id: 'bar', label: `Square bar ${bar}□`, spec: `${bar}×${bar} mm solid bar`, stockClass: 'steel-bar', materialId: 'ms-bar', unit: 'kg', unitPerMetre: barKg },
    ],
    parts,
    lumps: [],
    drivers: { joints, cuts: pieces, paintM2, hardwareSets: leaves * (t.config.hardwarePerLeaf ?? 1) },
    labour: [
      { id: 'cut', label: { en: 'Cutting & edge prep', te: 'కటింగ్ & అంచు సిద్ధం' }, minutesPerUnit: pieces * N.cutMin, minutesPerJob: 0 },
      { id: 'weld', label: { en: 'Fit-up, welding & grinding', te: 'ఫిట్-అప్, వెల్డింగ్ & గ్రైండింగ్' }, minutesPerUnit: joints * N.jointMin, minutesPerJob: 0 },
      { id: 'paint', label: { en: 'Primer & paint', te: 'ప్రైమర్ & పెయింట్' }, minutesPerUnit: paintM2 * N.paintMinPerM2, minutesPerJob: 0 },
      { id: 'hang', label: { en: 'Hinging & trial fit', te: 'హింజింగ్ & ట్రయల్ ఫిట్' }, minutesPerUnit: leaves * N.hangMinPerLeaf, minutesPerJob: 0 },
      { id: 'setup', label: { en: 'Layout & setup', te: 'లేఅవుట్ & సెటప్' }, minutesPerUnit: 0, minutesPerJob: N.setupMin },
    ],
    derived: [
      { key: 'leafW', label: { en: 'Leaf width', te: 'రెక్క వెడల్పు' }, value: round1(leafW), unit: 'mm' },
      { key: 'pickets', label: { en: 'Pickets (total)', te: 'పికెట్లు (మొత్తం)' }, value: n * leaves, unit: 'nos', decimals: 0 },
      { key: 'picketLen', label: { en: 'Picket length', te: 'పికెట్ పొడవు' }, value: round1(Math.max(0, clearH)), unit: 'mm' },
      { key: 'margin', label: { en: 'End margin each side', te: 'చివరి అంచు ఖాళీ' }, value: round1(margin), unit: 'mm' },
      { key: 'joints', label: { en: 'Weld joints', te: 'వెల్డ్ జాయింట్లు' }, value: joints, unit: 'nos', decimals: 0 },
      { key: 'net', label: { en: 'Net steel / unit', te: 'నికర స్టీల్ / యూనిట్' }, value: round2(netKg), unit: 'kg' },
    ],
    geometry: { views: [view, sec], overall: `${mm(W)} × ${mm(H)} mm` },
    issues,
  };
}

/* ------------------------------------------------------------------ */
/* Sheet-metal U-channel                                                */
/* ------------------------------------------------------------------ */

export function buildSteelChannel(t: ProductTemplate, p: ParamValues, ctx: BuildContext): BuildResult {
  const N = LABOUR_NORMS.steel;
  const L = pv(t, p, 'lengthMm');
  const B = pv(t, p, 'webMm');
  const A = pv(t, p, 'flangeMm');
  const T = pv(t, p, 'thicknessMm');
  const R = pv(t, p, 'radiusMm');
  const theta = BEND_ANGLE_DEG;
  const issues: Issue[] = [];

  const BA = bendAllowance(R, T, theta);
  const OSSB = outsideSetback(R, T, theta);
  const BD = bendDeduction(R, T, theta);
  const legFlat = A - OSSB;
  const webFlat = B - 2 * OSSB;
  const flat = legFlat * 2 + webFlat + 2 * BA; // = A + B + A − 2·BD

  if (webFlat <= 0) issues.push({ level: 'error', message: 'Web is too narrow for this thickness and bend radius.' });
  if (legFlat < 4 * T) {
    issues.push({ level: 'warn', message: `Flat flange leg ${round1(legFlat)} mm is below 4 × T (${round1(4 * T)} mm) — the press-brake die may not hold it.` });
  }
  if (R < 0.5 * T) issues.push({ level: 'warn', message: 'Bend radius below 0.5 × T risks cracking on the outer bend.' });

  const flatSafe = Math.max(flat, 0.1);
  const kgPerM = (flatSafe / 1000) * (T / 1000) * STEEL_DENSITY;
  const paintM2 = (2 * flatSafe * L) / 1e6;

  const parts: PartSpec[] = [
    { id: 'blank', label: `Blank ${round1(flatSafe)} × ${mm(L)}`, groupId: 'sheet', lengthMm: L, qty: 1 },
  ];

  /* Flat pattern */
  const fp = emptyView('flat', 'FLAT PATTERN (BLANK)');
  fp.rects = [{ kind: 'blank', x: 0, y: 0, w: L, h: flatSafe }];
  const z1 = legFlat;
  const z2 = legFlat + BA + webFlat;
  fp.lines = [
    { kind: 'bend', x1: 0, y1: z1, x2: L, y2: z1 },
    { kind: 'bend', x1: 0, y1: z1 + BA, x2: L, y2: z1 + BA },
    { kind: 'bend', x1: 0, y1: z2, x2: L, y2: z2 },
    { kind: 'bend', x1: 0, y1: z2 + BA, x2: L, y2: z2 + BA },
    { kind: 'centre', x1: 0, y1: z1 + BA / 2, x2: L, y2: z1 + BA / 2 },
    { kind: 'centre', x1: 0, y1: z2 + BA / 2, x2: L, y2: z2 + BA / 2 },
  ];
  fp.dims = [
    { a: [0, flatSafe], b: [L, flatSafe], side: 'bottom', level: 0, text: mm(L), emphasis: true },
    { a: [0, 0], b: [0, flatSafe], side: 'left', level: 1, text: `${round1(flatSafe)} flat`, emphasis: true },
    { a: [0, 0], b: [0, z1], side: 'left', level: 0, text: mm(legFlat) },
    { a: [0, z1], b: [0, z1 + BA], side: 'left', level: 0, text: `BA ${round2(BA)}` },
    { a: [0, z1 + BA], b: [0, z2], side: 'left', level: 0, text: mm(webFlat) },
    { a: [0, z2 + BA], b: [0, flatSafe], side: 'right', level: 0, text: mm(legFlat) },
  ];
  fp.notes = [
    `T ${T} · R ${R} · K ${K_FACTOR} · θ ${theta}°`,
    `BA ${round2(BA)} · OSSB ${round2(OSSB)} · BD ${round2(BD)} mm`,
  ];

  /* Formed profile */
  const pr = emptyView('profile', 'FORMED PROFILE (END VIEW)');
  pr.rects = [
    { kind: 'section', x: 0, y: A - T, w: B, h: T },
    { kind: 'section', x: 0, y: 0, w: T, h: A },
    { kind: 'section', x: B - T, y: 0, w: T, h: A },
  ];
  pr.dims = [
    { a: [0, A], b: [B, A], side: 'bottom', level: 0, text: mm(B) },
    { a: [0, 0], b: [0, A], side: 'left', level: 0, text: mm(A) },
    { a: [B, 0], b: [B, T], side: 'right', level: 0, text: `T ${T}` },
  ];
  pr.notes = [`INSIDE R ${R} · 2 × ${theta}° BENDS`];
  pr.maxHeightPx = 250;

  return {
    groups: [
      { id: 'sheet', label: `Sheet strip ${round1(flatSafe)} mm × ${T} mm`, spec: `${T} mm sheet, strip ${round1(flatSafe)} mm wide`, stockClass: 'steel-sheet', materialId: ctx.gradeId, unit: 'kg', unitPerMetre: kgPerM },
    ],
    parts,
    lumps: [],
    drivers: { cuts: 1, bends: 2, paintM2, hardwareSets: 0 },
    labour: [
      { id: 'cut', label: { en: 'Shearing blank', te: 'బ్లాంక్ షియరింగ్' }, minutesPerUnit: N.cutMin, minutesPerJob: 0 },
      { id: 'bend', label: { en: 'Press-brake bending', te: 'ప్రెస్-బ్రేక్ బెండింగ్' }, minutesPerUnit: 2 * N.bendMin + L / 400, minutesPerJob: 0 },
      { id: 'paint', label: { en: 'Primer & paint', te: 'ప్రైమర్ & పెయింట్' }, minutesPerUnit: paintM2 * N.paintMinPerM2, minutesPerJob: 0 },
      { id: 'setup', label: { en: 'Brake setup & trial bend', te: 'బ్రేక్ సెటప్ & ట్రయల్ బెండ్' }, minutesPerUnit: 0, minutesPerJob: N.setupMin },
    ],
    derived: [
      { key: 'flat', label: { en: 'Flat blank width', te: 'ఫ్లాట్ బ్లాంక్ వెడల్పు' }, value: round2(flatSafe), unit: 'mm' },
      { key: 'ba', label: { en: 'Bend allowance BA', te: 'బెండ్ అలవెన్స్ BA' }, value: round2(BA), unit: 'mm' },
      { key: 'ossb', label: { en: 'Outside setback', te: 'ఔట్‌సైడ్ సెట్‌బ్యాక్' }, value: round2(OSSB), unit: 'mm' },
      { key: 'bd', label: { en: 'Bend deduction BD', te: 'బెండ్ డిడక్షన్ BD' }, value: round2(BD), unit: 'mm' },
      { key: 'net', label: { en: 'Net steel / unit', te: 'నికర స్టీల్ / యూనిట్' }, value: round2((kgPerM * L) / 1000), unit: 'kg' },
    ],
    geometry: { views: [fp, pr], overall: `${mm(L)} × ${mm(B)} × ${mm(A)} mm` },
    issues,
  };
}
