/**
 * Tirupati-region workshop presets.
 *
 * ALL RATES ARE ILLUSTRATIVE STARTING POINTS (₹, ex-GST) for field study — operators are
 * expected to overwrite them in the Rate Card tab with the prices they actually pay.
 */
import type {
  Cluster,
  ConsumableDef,
  DomainId,
  LengthUnit,
  LocalizedText,
  MaterialDef,
  ProductTemplate,
  RateCard,
  StockClassId,
  StockConfig,
  WastageFactorDef,
} from '../types/workshop';

/* ------------------------------------------------------------------ */
/* Physical / standards constants                                       */
/* ------------------------------------------------------------------ */

/** Density of mild steel (kg/m³). */
export const STEEL_DENSITY = 7850;
/** Neutral-axis (K) factor for sheet-metal bend allowance — mild steel, air bending. */
export const K_FACTOR = 0.44;
/** Bend angle used for sheet-metal templates (degrees). */
export const BEND_ANGLE_DEG = 90;
/** Extra stile length (mm) left as a horn beyond a mortise-and-tenon joint. */
export const HORN_MM = 65;
/** Tenon length added to each end of a rail (mm). */
export const TENON_MM = 50;
/** Planer dressing loss (mm, total per dimension) from nominal to finished size. */
export const PLANER_LOSS_MM = 6;
/** English cotton count constant: W[kg] = L[m] × 0.5905 / (Ne × 1000). */
export const COTTON_COUNT_CONST = 0.5905;
export const CFT_PER_M3 = 35.3146667;
export const MM_PER_FT = 304.8;
export const MM_PER_IN = 25.4;
export const SQFT_PER_M2 = 10.7639104;

/** Productive hours per worker per day used in lead-time estimates. */
export const PRODUCTIVE_HOURS_PER_DAY = 7;
/** Illustrative lowest defensible hourly wage — used only for a warning in the Rate Card tab. */
export const FAIR_WAGE_FLOOR_PER_HR = 80;
export const DEFAULT_MARGIN_PCT = 0.2;

export const LABOUR_NORMS = {
  steel: {
    cutMin: 2.5,
    jointMin: 3.5,
    paintMinPerM2: 14,
    bendMin: 3.5,
    setupMin: 30,
    hangMinPerLeaf: 60,
  },
  timber: {
    cutMin: 4,
    jointMin: 18,
    planeMinPerCft: 25,
    polishMinPerSqft: 3.5,
    setupMin: 45,
    assembleMin: 40,
  },
  textile: {
    warpPrepMinPerEnd: 0.045,
    picksPerHour: 1100,
    zariPicksPerHour: 250,
    finishMinPerMetre: 4,
    setupMin: 60,
    /** Kalamkari painting / printing hours per m² of decorated area. */
    printHoursPerM2: { 1: 3.5, 2: 12 } as Record<number, number>,
  },
} as const;

/* ------------------------------------------------------------------ */
/* Clusters                                                             */
/* ------------------------------------------------------------------ */

export const CLUSTERS: Cluster[] = [
  {
    id: 'cl-renigunta-ms',
    domain: 'steel',
    name: { en: 'Renigunta MS Fabricators', te: 'రేణిగుంట MS ఫ్యాబ్రికేటర్లు' },
    location: 'Renigunta – Yerpedu belt, Tirupati',
    blurb: {
      en: 'Gates, grills, frames and structural jobs in hollow sections.',
      te: 'హాలో సెక్షన్లతో గేట్లు, గ్రిల్స్, ఫ్రేమ్‌లు, నిర్మాణ పనులు.',
    },
    standards: ['IS 4923', 'IS 2062', 'IS 800'],
    crewSize: 3,
    queueDays: 2,
    templateIds: ['ms-swing-gate', 'ms-window-grill'],
  },
  {
    id: 'cl-tirupati-sheet',
    domain: 'steel',
    name: { en: 'Tirupati Sheet-Metal Job Shops', te: 'తిరుపతి షీట్-మెటల్ జాబ్ షాపులు' },
    location: 'Tirupati urban job shops',
    blurb: {
      en: 'Press-brake and shear work: channels, trays, boxes, grills.',
      te: 'ప్రెస్-బ్రేక్, షియర్ పని: ఛానల్స్, ట్రేలు, బాక్సులు, గ్రిల్స్.',
    },
    standards: ['DIN 6935', 'IS 513', 'IS 277'],
    crewSize: 2,
    queueDays: 1,
    templateIds: ['gi-sheet-channel', 'ms-window-grill'],
  },
  {
    id: 'cl-chandragiri-teak',
    domain: 'timber',
    name: { en: 'Chandragiri Teak & Sal Joinery', te: 'చంద్రగిరి టేకు & సాల్ జాయినరీ' },
    location: 'Tirupati – Chandragiri workshops',
    blurb: {
      en: 'Door and window frames, panelled shutters in teak and sal.',
      te: 'టేకు, సాల్‌తో తలుపు, కిటికీ చౌకట్లు, ప్యానెల్ షట్టర్లు.',
    },
    standards: ['IS 1003', 'IS 4021', 'CFT'],
    crewSize: 3,
    queueDays: 4,
    templateIds: ['teak-door-frame', 'window-frame', 'panelled-shutter'],
  },
  {
    id: 'cl-venkatagiri',
    domain: 'textile',
    name: { en: 'Venkatagiri Handloom Weavers', te: 'వెంకటగిరి చేనేత కార్మికులు' },
    location: 'Venkatagiri, Tirupati district',
    blurb: {
      en: 'Fine cotton sarees with zari borders, woven on pit looms.',
      te: 'పిట్ మగ్గాలపై జరీ అంచులతో నేసిన సన్నని నూలు చీరలు.',
    },
    standards: ['Ne (English count)', 'EPI / PPI'],
    crewSize: 2,
    queueDays: 5,
    templateIds: ['venkatagiri-saree', 'handloom-bedspread'],
  },
  {
    id: 'cl-srikalahasti',
    domain: 'textile',
    name: { en: 'Srikalahasti Kalamkari Artisans', te: 'శ్రీకాళహస్తి కలంకారీ కళాకారులు' },
    location: 'Srikalahasti, Tirupati district',
    blurb: {
      en: 'Hand-drawn (kalam) and block-printed natural-dye textiles.',
      te: 'చేతి కలం, బ్లాక్ ప్రింట్ సహజ రంగుల వస్త్రాలు.',
    },
    standards: ['Ne (English count)', 'Natural dyes'],
    crewSize: 3,
    queueDays: 6,
    templateIds: ['kalamkari-dupatta', 'handloom-bedspread'],
  },
];

/** ₹ per labour hour, keyed by cluster. */
export const DEFAULT_LABOUR_RATES: Record<string, number> = {
  'cl-renigunta-ms': 140,
  'cl-tirupati-sheet': 150,
  'cl-chandragiri-teak': 170,
  'cl-venkatagiri': 90,
  'cl-srikalahasti': 120,
};

/* ------------------------------------------------------------------ */
/* Materials                                                            */
/* ------------------------------------------------------------------ */

export const MATERIALS: MaterialDef[] = [
  // Steel — hollow sections (IS 4923)
  {
    id: 'ms-rhs-yst210',
    domain: 'steel',
    name: { en: 'MS Hollow Section — Yst 210', te: 'MS హాలో సెక్షన్ — Yst 210' },
    spec: 'IS 4923 Yst 210',
    unit: 'kg',
    defaultRate: 68,
    selectable: true,
  },
  {
    id: 'ms-rhs-yst240',
    domain: 'steel',
    name: { en: 'MS Hollow Section — Yst 240', te: 'MS హాలో సెక్షన్ — Yst 240' },
    spec: 'IS 4923 Yst 240',
    unit: 'kg',
    defaultRate: 72,
    selectable: true,
  },
  {
    id: 'ms-rhs-yst310',
    domain: 'steel',
    name: { en: 'MS Hollow Section — Yst 310', te: 'MS హాలో సెక్షన్ — Yst 310' },
    spec: 'IS 4923 Yst 310',
    unit: 'kg',
    defaultRate: 78,
    selectable: true,
  },
  {
    id: 'ms-bar',
    domain: 'steel',
    name: { en: 'MS Square Bar (pickets)', te: 'MS స్క్వేర్ బార్ (పికెట్లు)' },
    spec: 'IS 2062 E250',
    unit: 'kg',
    defaultRate: 62,
    selectable: false,
  },
  // Steel — sheet
  {
    id: 'ms-sheet-cr',
    domain: 'steel',
    name: { en: 'MS CR Sheet', te: 'MS CR షీట్' },
    spec: 'IS 513 CR',
    unit: 'kg',
    defaultRate: 71,
    selectable: true,
  },
  {
    id: 'ms-sheet-hr',
    domain: 'steel',
    name: { en: 'MS HR Sheet', te: 'MS HR షీట్' },
    spec: 'IS 1079 HR',
    unit: 'kg',
    defaultRate: 64,
    selectable: true,
  },
  {
    id: 'gi-sheet',
    domain: 'steel',
    name: { en: 'GI / GP Sheet', te: 'GI / GP షీట్' },
    spec: 'IS 277 GP',
    unit: 'kg',
    defaultRate: 76,
    selectable: true,
  },
  // Timber
  {
    id: 'teak-plantation',
    domain: 'timber',
    name: { en: 'Plantation Teak', te: 'ప్లాంటేషన్ టేకు' },
    spec: 'IS 1003 · nominal CFT',
    unit: 'CFT',
    defaultRate: 4200,
    selectable: true,
  },
  {
    id: 'teak-premium',
    domain: 'timber',
    name: { en: 'Premium Seasoned Teak', te: 'ప్రీమియం సీజన్డ్ టేకు' },
    spec: 'IS 1003 · nominal CFT',
    unit: 'CFT',
    defaultRate: 7200,
    selectable: true,
  },
  {
    id: 'sal',
    domain: 'timber',
    name: { en: 'Sal (Shorea robusta)', te: 'సాల్ (సాల్ కలప)' },
    spec: 'IS 1003 · nominal CFT',
    unit: 'CFT',
    defaultRate: 3100,
    selectable: true,
  },
  // Textile — cotton yarn by English count
  {
    id: 'cotton-20s',
    domain: 'textile',
    name: { en: 'Cotton yarn 20s Ne', te: 'నూలు 20s Ne' },
    spec: 'Ne 20',
    unit: 'kg',
    defaultRate: 230,
    selectable: true,
    ne: 20,
  },
  {
    id: 'cotton-40s',
    domain: 'textile',
    name: { en: 'Cotton yarn 40s Ne', te: 'నూలు 40s Ne' },
    spec: 'Ne 40',
    unit: 'kg',
    defaultRate: 285,
    selectable: true,
    ne: 40,
  },
  {
    id: 'cotton-60s',
    domain: 'textile',
    name: { en: 'Cotton yarn 60s Ne', te: 'నూలు 60s Ne' },
    spec: 'Ne 60',
    unit: 'kg',
    defaultRate: 370,
    selectable: true,
    ne: 60,
  },
  {
    id: 'cotton-80s',
    domain: 'textile',
    name: { en: 'Cotton yarn 80s Ne', te: 'నూలు 80s Ne' },
    spec: 'Ne 80',
    unit: 'kg',
    defaultRate: 470,
    selectable: true,
    ne: 80,
  },
  {
    id: 'cotton-100s',
    domain: 'textile',
    name: { en: 'Cotton yarn 100s Ne', te: 'నూలు 100s Ne' },
    spec: 'Ne 100',
    unit: 'kg',
    defaultRate: 590,
    selectable: true,
    ne: 100,
  },
  {
    id: 'zari-metallic',
    domain: 'textile',
    name: { en: 'Zari thread (metallic)', te: 'జరీ దారం (మెటాలిక్)' },
    spec: 'Imitation / metallic zari',
    unit: 'kg',
    defaultRate: 3800,
    selectable: false,
  },
];

export const MATERIAL_BY_ID: Record<string, MaterialDef> = Object.fromEntries(
  MATERIALS.map((m) => [m.id, m]),
);

/* ------------------------------------------------------------------ */
/* Consumables & wastage                                                */
/* ------------------------------------------------------------------ */

export const CONSUMABLES: ConsumableDef[] = [
  // Steel
  { id: 'st-electrode', domain: 'steel', name: { en: 'Welding electrodes (E6013)', te: 'వెల్డింగ్ ఎలక్ట్రోడ్లు' }, driver: 'joints', basisLabel: 'per weld joint', defaultRate: 4.5 },
  { id: 'st-disc', domain: 'steel', name: { en: 'Cutting & grinding discs', te: 'కటింగ్ & గ్రైండింగ్ డిస్కులు' }, driver: 'cuts', basisLabel: 'per cut', defaultRate: 6 },
  { id: 'st-paint', domain: 'steel', name: { en: 'Primer + enamel paint', te: 'ప్రైమర్ + ఎనామెల్ పెయింట్' }, driver: 'paintM2', basisLabel: 'per m² painted', defaultRate: 140 },
  { id: 'st-hardware', domain: 'steel', name: { en: 'Hinges / lugs / latch set', te: 'హింజ్‌లు / లగ్స్ / లాచ్ సెట్' }, driver: 'hardwareSets', basisLabel: 'per hardware set', defaultRate: 450 },
  { id: 'st-bend', domain: 'steel', name: { en: 'Press-brake tooling & oil', te: 'ప్రెస్-బ్రేక్ టూలింగ్ & ఆయిల్' }, driver: 'bends', basisLabel: 'per bend', defaultRate: 3 },
  // Timber
  { id: 'tm-saw', domain: 'timber', name: { en: 'Saw blades & planer knives', te: 'రంపపు బ్లేడ్లు & ప్లేనర్ నైవ్స్' }, driver: 'cuts', basisLabel: 'per cut', defaultRate: 4 },
  { id: 'tm-glue', domain: 'timber', name: { en: 'Glue, dowels & wedges', te: 'జిగురు, డోవెల్స్ & వెడ్జ్‌లు' }, driver: 'joinery', basisLabel: 'per joint', defaultRate: 35 },
  { id: 'tm-polish', domain: 'timber', name: { en: 'Sealer, polish & sandpaper', te: 'సీలర్, పాలిష్ & సాండ్‌పేపర్' }, driver: 'polishSqft', basisLabel: 'per sq ft finished', defaultRate: 22 },
  { id: 'tm-hardware', domain: 'timber', name: { en: 'Hinges, bolts & holdfasts', te: 'హింజ్‌లు, బోల్టులు & హోల్డ్‌ఫాస్ట్‌లు' }, driver: 'hardwareSets', basisLabel: 'per hardware set', defaultRate: 420 },
  // Textile
  { id: 'tx-process', domain: 'textile', name: { en: 'Winding, sizing & dyeing', te: 'వైండింగ్, సైజింగ్ & రంగులద్దడం' }, driver: 'kgYarn', basisLabel: 'per kg yarn', defaultRate: 180 },
  { id: 'tx-finish', domain: 'textile', name: { en: 'Washing, finishing & ironing', te: 'ఉతకడం, ఫినిషింగ్ & ఇస్త్రీ' }, driver: 'finishedMetres', basisLabel: 'per finished metre', defaultRate: 16 },
  { id: 'tx-dye', domain: 'textile', name: { en: 'Natural dyes & mordants', te: 'సహజ రంగులు & మోర్డెంట్లు' }, driver: 'printM2', basisLabel: 'per m² decorated', defaultRate: 420 },
  { id: 'tx-pack', domain: 'textile', name: { en: 'Packing, tags & labels', te: 'ప్యాకింగ్, ట్యాగ్‌లు & లేబుళ్లు' }, driver: 'pieces', basisLabel: 'per piece', defaultRate: 30 },
];

export const WASTAGE_FACTORS: WastageFactorDef[] = [
  { id: 'st-crop', domain: 'steel', name: { en: 'End crop & handling', te: 'చివరి కోత & హ్యాండ్లింగ్' }, defaultValue: 0.03 },
  { id: 'st-kerf', domain: 'steel', name: { en: 'Cut-off kerf & short ends', te: 'కట్ కెర్ఫ్ & చిన్న ముక్కలు' }, defaultValue: 0.025 },
  { id: 'st-rework', domain: 'steel', name: { en: 'Fit-up rework', te: 'ఫిట్-అప్ రీవర్క్' }, defaultValue: 0.015 },
  { id: 'tm-planer', domain: 'timber', name: { en: 'Planer dressing', te: 'ప్లేనర్ రంద' }, defaultValue: 0.06 },
  { id: 'tm-kerf', domain: 'timber', name: { en: 'Saw kerf', te: 'రంపపు కెర్ఫ్' }, defaultValue: 0.03 },
  { id: 'tm-defect', domain: 'timber', name: { en: 'Knots, checks & defects', te: 'ముడులు, పగుళ్లు & లోపాలు' }, defaultValue: 0.05 },
  { id: 'tx-wind', domain: 'textile', name: { en: 'Winding & sizing loss', te: 'వైండింగ్ & సైజింగ్ నష్టం' }, defaultValue: 0.03 },
  { id: 'tx-thrum', domain: 'textile', name: { en: 'Loom thrum & beam ends', te: 'మగ్గం థ్రమ్ & బీమ్ చివరలు' }, defaultValue: 0.04 },
  { id: 'tx-reject', domain: 'textile', name: { en: 'Selvedge & rejects', te: 'అంచులు & తిరస్కరణలు' }, defaultValue: 0.02 },
];

/* ------------------------------------------------------------------ */
/* Stock classes                                                        */
/* ------------------------------------------------------------------ */

export const STOCK_CLASS_META: Record<
  StockClassId,
  { label: { en: string; te: string }; domain: DomainId; cutToOrder: boolean; defaults: StockConfig }
> = {
  'steel-section': {
    label: { en: 'MS hollow section bars', te: 'MS హాలో సెక్షన్ బార్లు' },
    domain: 'steel',
    cutToOrder: false,
    defaults: { lengthMm: 6000, kerfMm: 3, endTrimMm: 10, minReusableMm: 250 },
  },
  'steel-bar': {
    label: { en: 'MS solid bars', te: 'MS సాలిడ్ బార్లు' },
    domain: 'steel',
    cutToOrder: false,
    defaults: { lengthMm: 6000, kerfMm: 2, endTrimMm: 10, minReusableMm: 250 },
  },
  'steel-sheet': {
    label: { en: 'Sheet strips (sheared)', te: 'షీట్ స్ట్రిప్స్ (షియర్)' },
    domain: 'steel',
    cutToOrder: false,
    defaults: { lengthMm: 2500, kerfMm: 2, endTrimMm: 5, minReusableMm: 300 },
  },
  timber: {
    label: { en: 'Timber planks / scantlings', te: 'కలప పలకలు / స్కాంట్లింగ్' },
    domain: 'timber',
    cutToOrder: false,
    defaults: { lengthMm: 3660, kerfMm: 4, endTrimMm: 25, minReusableMm: 300 },
  },
  warp: {
    label: { en: 'Loom warp length', te: 'మగ్గం వార్ప్ పొడవు' },
    domain: 'textile',
    cutToOrder: true,
    defaults: { lengthMm: 24000, kerfMm: 100, endTrimMm: 300, minReusableMm: 1200 },
  },
};

/* ------------------------------------------------------------------ */
/* Product templates                                                    */
/* ------------------------------------------------------------------ */

const opt = (values: number[], fmt: (v: number) => string = String) =>
  values.map((value) => ({ value, label: fmt(value) }));

const STEEL_GRADES = ['ms-rhs-yst210', 'ms-rhs-yst240', 'ms-rhs-yst310'];

export const TEMPLATES: ProductTemplate[] = [
  /* ------------------------------ STEEL ------------------------------ */
  {
    id: 'ms-swing-gate',
    domain: 'steel',
    geometry: 'steel-leaf',
    code: 'GT',
    name: { en: 'MS Swing Gate (2-leaf)', te: 'MS స్వింగ్ గేట్ (2 రెక్కలు)' },
    description: {
      en: 'Double-leaf swing gate: hollow-section frame, square-bar pickets at set pitch, optional mid rails.',
      te: 'రెండు రెక్కల గేట్: హాలో సెక్షన్ ఫ్రేమ్, నిర్దిష్ట దూరంలో స్క్వేర్ బార్ పికెట్లు.',
    },
    standard: 'IS 4923 / IS 2062',
    params: [
      { key: 'widthMm', label: { en: 'Overall width', te: 'మొత్తం వెడల్పు' }, kind: 'length', unit: 'mm', min: 2400, max: 6000, step: 50, default: 3000 },
      { key: 'heightMm', label: { en: 'Overall height', te: 'మొత్తం ఎత్తు' }, kind: 'length', unit: 'mm', min: 1200, max: 2400, step: 50, default: 1500 },
      { key: 'tubeMm', label: { en: 'Frame tube (square)', te: 'ఫ్రేమ్ ట్యూబ్ (చతురస్రం)' }, kind: 'select', unit: 'mm', min: 25, max: 60, step: 1, default: 40, options: opt([25, 32, 40, 50, 60], (v) => `${v} × ${v} mm`) },
      { key: 'wallMm', label: { en: 'Tube wall thickness', te: 'ట్యూబ్ గోడ మందం' }, kind: 'number', unit: 'mm', min: 1.2, max: 4, step: 0.1, default: 2, hint: { en: 'IS 4923 typical: 25×1.6, 40×2.0, 50×2.9', te: 'IS 4923 typical: 25×1.6, 40×2.0, 50×2.9' } },
      { key: 'barMm', label: { en: 'Picket bar (square)', te: 'పికెట్ బార్ (చతురస్రం)' }, kind: 'select', unit: 'mm', min: 10, max: 16, step: 1, default: 12, options: opt([10, 12, 16], (v) => `${v} × ${v} mm`) },
      { key: 'pitchMm', label: { en: 'Picket pitch (c/c)', te: 'పికెట్ దూరం (c/c)' }, kind: 'number', unit: 'mm', min: 80, max: 250, step: 5, default: 110, hint: { en: 'Centre-to-centre; keep the clear gap ≤ 100 mm for child safety', te: 'సెంటర్-టు-సెంటర్; పిల్లల భద్రతకు ఖాళీ ≤ 100 mm' } },
      { key: 'midRails', label: { en: 'Mid rails', te: 'మధ్య రైల్స్' }, kind: 'number', unit: 'nos', min: 0, max: 3, step: 1, default: 2, integer: true },
    ],
    config: { leaves: 2, gapMm: 20, hardwarePerLeaf: 1 },
    gradeIds: STEEL_GRADES,
    defaultGradeId: 'ms-rhs-yst210',
    defaultUnit: 'ft',
    finishingDays: 1,
  },
  {
    id: 'ms-window-grill',
    domain: 'steel',
    geometry: 'steel-leaf',
    code: 'WG',
    name: { en: 'MS Window Grill', te: 'MS కిటికీ గ్రిల్' },
    description: {
      en: 'Single-panel window grill: tube frame, square-bar pickets, optional cross rails.',
      te: 'ఒక ప్యానెల్ కిటికీ గ్రిల్: ట్యూబ్ ఫ్రేమ్, బార్ పికెట్లు, క్రాస్ రైల్స్.',
    },
    standard: 'IS 4923 / IS 2062',
    params: [
      { key: 'widthMm', label: { en: 'Overall width', te: 'మొత్తం వెడల్పు' }, kind: 'length', unit: 'mm', min: 600, max: 2400, step: 25, default: 1200 },
      { key: 'heightMm', label: { en: 'Overall height', te: 'మొత్తం ఎత్తు' }, kind: 'length', unit: 'mm', min: 600, max: 1800, step: 25, default: 1200 },
      { key: 'tubeMm', label: { en: 'Frame tube (square)', te: 'ఫ్రేమ్ ట్యూబ్ (చతురస్రం)' }, kind: 'select', unit: 'mm', min: 20, max: 40, step: 1, default: 25, options: opt([20, 25, 32, 40], (v) => `${v} × ${v} mm`) },
      { key: 'wallMm', label: { en: 'Tube wall thickness', te: 'ట్యూబ్ గోడ మందం' }, kind: 'number', unit: 'mm', min: 1.2, max: 3, step: 0.1, default: 1.6 },
      { key: 'barMm', label: { en: 'Picket bar (square)', te: 'పికెట్ బార్ (చతురస్రం)' }, kind: 'select', unit: 'mm', min: 8, max: 16, step: 1, default: 10, options: opt([8, 10, 12, 16], (v) => `${v} × ${v} mm`) },
      { key: 'pitchMm', label: { en: 'Picket pitch (c/c)', te: 'పికెట్ దూరం (c/c)' }, kind: 'number', unit: 'mm', min: 70, max: 200, step: 5, default: 100 },
      { key: 'midRails', label: { en: 'Cross rails', te: 'క్రాస్ రైల్స్' }, kind: 'number', unit: 'nos', min: 0, max: 3, step: 1, default: 1, integer: true },
    ],
    config: { leaves: 1, gapMm: 0, hardwarePerLeaf: 1 },
    gradeIds: STEEL_GRADES,
    defaultGradeId: 'ms-rhs-yst210',
    defaultUnit: 'ft',
    finishingDays: 1,
  },
  {
    id: 'gi-sheet-channel',
    domain: 'steel',
    geometry: 'steel-channel',
    code: 'SC',
    name: { en: 'Sheet-Metal U-Channel / Tray', te: 'షీట్-మెటల్ U-ఛానల్ / ట్రే' },
    description: {
      en: 'Press-brake U-channel with 2 × 90° bends; flat blank from BA = π/180 · (R + K·T) · θ, K = 0.44.',
      te: '2 × 90° బెండ్‌లతో U-ఛానల్; ఫ్లాట్ బ్లాంక్ BA = π/180·(R+K·T)·θ, K = 0.44.',
    },
    standard: 'DIN 6935 / IS 513',
    params: [
      { key: 'lengthMm', label: { en: 'Channel length', te: 'ఛానల్ పొడవు' }, kind: 'length', unit: 'mm', min: 200, max: 3000, step: 10, default: 1200 },
      { key: 'webMm', label: { en: 'Web (outside)', te: 'వెబ్ (బయట)' }, kind: 'number', unit: 'mm', min: 40, max: 600, step: 1, default: 150 },
      { key: 'flangeMm', label: { en: 'Flange height (outside)', te: 'ఫ్లాంజ్ ఎత్తు (బయట)' }, kind: 'number', unit: 'mm', min: 15, max: 150, step: 1, default: 50 },
      { key: 'thicknessMm', label: { en: 'Sheet thickness T', te: 'షీట్ మందం T' }, kind: 'select', unit: 'mm', min: 0.8, max: 3, step: 0.1, default: 1.6, options: opt([0.8, 1, 1.2, 1.6, 2, 2.5, 3], (v) => `${v} mm`) },
      { key: 'radiusMm', label: { en: 'Inside bend radius R', te: 'లోపలి బెండ్ వ్యాసార్థం R' }, kind: 'number', unit: 'mm', min: 0.5, max: 8, step: 0.1, default: 2, hint: { en: 'Rule of thumb: R ≈ T for mild steel', te: 'సాధారణంగా R ≈ T' } },
    ],
    config: {},
    gradeIds: ['ms-sheet-cr', 'ms-sheet-hr', 'gi-sheet'],
    defaultGradeId: 'gi-sheet',
    defaultUnit: 'mm',
    finishingDays: 1,
  },

  /* ------------------------------ TIMBER ------------------------------ */
  {
    id: 'teak-door-frame',
    domain: 'timber',
    geometry: 'timber-frame',
    code: 'DF',
    name: { en: 'Door Frame (Chaukhat)', te: 'తలుపు చౌకట్' },
    description: {
      en: 'Mortise-and-tenon door frame: two stiles with +65 mm horns, one head rail.',
      te: 'మోర్టైజ్-టెనన్ తలుపు చౌకట్: రెండు నిలువు కమ్మీలు (+65 mm హార్న్), ఒక పై కమ్మీ.',
    },
    standard: 'IS 1003 / IS 4021',
    params: [
      { key: 'openingW', label: { en: 'Clear opening width', te: 'ఖాళీ వెడల్పు' }, kind: 'length', unit: 'mm', min: 600, max: 1500, step: 25, default: 900 },
      { key: 'openingH', label: { en: 'Clear opening height', te: 'ఖాళీ ఎత్తు' }, kind: 'length', unit: 'mm', min: 1800, max: 2400, step: 25, default: 2100 },
      { key: 'secW', label: { en: 'Section width (nominal)', te: 'సెక్షన్ వెడల్పు (నామమాత్ర)' }, kind: 'number', unit: 'mm', min: 75, max: 200, step: 5, default: 100, hint: { en: 'Nominal 4″ = 100 mm', te: 'నామమాత్ర 4″ = 100 mm' } },
      { key: 'secT', label: { en: 'Section depth (nominal)', te: 'సెక్షన్ మందం (నామమాత్ర)' }, kind: 'number', unit: 'mm', min: 50, max: 125, step: 5, default: 75, hint: { en: 'Nominal 3″ = 75 mm', te: 'నామమాత్ర 3″ = 75 mm' } },
    ],
    config: { hornsPerStile: 1, hasSill: 0, hardwareSets: 1 },
    gradeIds: ['teak-plantation', 'teak-premium', 'sal'],
    defaultGradeId: 'teak-plantation',
    defaultUnit: 'ft',
    finishingDays: 2,
  },
  {
    id: 'window-frame',
    domain: 'timber',
    geometry: 'timber-frame',
    code: 'WF',
    name: { en: 'Window Frame (with sill)', te: 'కిటికీ చౌకట్ (సిల్‌తో)' },
    description: {
      en: 'Window frame with head, sill, horns at both stile ends, optional mullions and transoms.',
      te: 'పై, కింద కమ్మీలతో కిటికీ చౌకట్; రెండు చివర్లలో హార్న్; ముల్లియన్లు, ట్రాన్సమ్‌లు.',
    },
    standard: 'IS 1003 / IS 4021',
    params: [
      { key: 'openingW', label: { en: 'Clear opening width', te: 'ఖాళీ వెడల్పు' }, kind: 'length', unit: 'mm', min: 450, max: 1800, step: 25, default: 1200 },
      { key: 'openingH', label: { en: 'Clear opening height', te: 'ఖాళీ ఎత్తు' }, kind: 'length', unit: 'mm', min: 600, max: 1800, step: 25, default: 1200 },
      { key: 'secW', label: { en: 'Section width (nominal)', te: 'సెక్షన్ వెడల్పు (నామమాత్ర)' }, kind: 'number', unit: 'mm', min: 60, max: 150, step: 5, default: 75 },
      { key: 'secT', label: { en: 'Section depth (nominal)', te: 'సెక్షన్ మందం (నామమాత్ర)' }, kind: 'number', unit: 'mm', min: 50, max: 100, step: 5, default: 65 },
      { key: 'mullions', label: { en: 'Vertical mullions', te: 'నిలువు ముల్లియన్లు' }, kind: 'number', unit: 'nos', min: 0, max: 3, step: 1, default: 1, integer: true },
      { key: 'transoms', label: { en: 'Horizontal transoms', te: 'అడ్డు ట్రాన్సమ్‌లు' }, kind: 'number', unit: 'nos', min: 0, max: 2, step: 1, default: 0, integer: true },
    ],
    config: { hornsPerStile: 2, hasSill: 1, hardwareSets: 1 },
    gradeIds: ['teak-plantation', 'teak-premium', 'sal'],
    defaultGradeId: 'sal',
    defaultUnit: 'ft',
    finishingDays: 2,
  },
  {
    id: 'panelled-shutter',
    domain: 'timber',
    geometry: 'timber-shutter',
    code: 'PS',
    name: { en: 'Panelled Door Shutter', te: 'ప్యానెల్ తలుపు రెక్క' },
    description: {
      en: 'Stile-and-rail shutter with top, lock and bottom rails and edge-jointed raised panels.',
      te: 'స్టైల్-రైల్ రెక్క: పై, మధ్య, కింది రైల్స్ మరియు ప్యానెల్ బోర్డులు.',
    },
    standard: 'IS 1003 / IS 1568',
    params: [
      { key: 'widthMm', label: { en: 'Shutter width', te: 'రెక్క వెడల్పు' }, kind: 'length', unit: 'mm', min: 600, max: 1200, step: 25, default: 900 },
      { key: 'heightMm', label: { en: 'Shutter height', te: 'రెక్క ఎత్తు' }, kind: 'length', unit: 'mm', min: 1800, max: 2400, step: 25, default: 2100 },
      { key: 'thickMm', label: { en: 'Shutter thickness', te: 'రెక్క మందం' }, kind: 'number', unit: 'mm', min: 30, max: 50, step: 1, default: 38 },
      { key: 'stileMm', label: { en: 'Stile & top-rail width', te: 'స్టైల్ & పై రైల్ వెడల్పు' }, kind: 'number', unit: 'mm', min: 80, max: 140, step: 5, default: 100 },
      { key: 'bottomRailMm', label: { en: 'Bottom rail width', te: 'కింది రైల్ వెడల్పు' }, kind: 'number', unit: 'mm', min: 150, max: 300, step: 5, default: 200 },
      { key: 'panelCols', label: { en: 'Panel columns', te: 'ప్యానెల్ వరుసలు' }, kind: 'select', unit: 'nos', min: 1, max: 2, step: 1, default: 1, options: opt([1, 2], (v) => (v === 1 ? '1 (2 panels)' : '2 (4 panels)')) },
    ],
    config: { hardwareSets: 2, boardWidthMm: 150, panelThickMm: 18, grooveMm: 12 },
    gradeIds: ['teak-plantation', 'teak-premium', 'sal'],
    defaultGradeId: 'teak-plantation',
    defaultUnit: 'ft',
    finishingDays: 3,
  },

  /* ------------------------------ TEXTILE ------------------------------ */
  {
    id: 'venkatagiri-saree',
    domain: 'textile',
    geometry: 'textile-piece',
    code: 'VS',
    name: { en: 'Venkatagiri Handloom Saree', te: 'వెంకటగిరి చేనేత చీర' },
    description: {
      en: 'Fine cotton saree: warp ends from EPI, weft picks from PPI, zari-bordered extra-weft.',
      te: 'సన్నని నూలు చీర: EPI నుండి వార్ప్ ఎండ్స్, PPI నుండి వెఫ్ట్ పిక్స్, జరీ అంచు.',
    },
    standard: 'Ne · EPI · PPI',
    params: [
      { key: 'widthMm', label: { en: 'Fabric width', te: 'వస్త్రం వెడల్పు' }, kind: 'length', unit: 'mm', min: 900, max: 1300, step: 10, default: 1117 },
      { key: 'lengthMm', label: { en: 'Finished length', te: 'పూర్తి పొడవు' }, kind: 'length', unit: 'mm', min: 4000, max: 6500, step: 50, default: 5500 },
      { key: 'epi', label: { en: 'EPI (ends per inch)', te: 'EPI (అంగుళానికి ఎండ్స్)' }, kind: 'number', unit: 'ends/in', min: 40, max: 120, step: 1, default: 80, integer: true },
      { key: 'ppi', label: { en: 'PPI (picks per inch)', te: 'PPI (అంగుళానికి పిక్స్)' }, kind: 'number', unit: 'picks/in', min: 30, max: 110, step: 1, default: 72, integer: true },
      { key: 'borderMm', label: { en: 'Zari border (each side)', te: 'జరీ అంచు (ప్రతి వైపు)' }, kind: 'number', unit: 'mm', min: 0, max: 150, step: 5, default: 75 },
      { key: 'zariPpi', label: { en: 'Zari picks per inch', te: 'జరీ పిక్స్ / అంగుళం' }, kind: 'number', unit: 'picks/in', min: 0, max: 40, step: 1, default: 24, integer: true },
      { key: 'selvedgeEnds', label: { en: 'Selvedge ends (each side)', te: 'సెల్వెజ్ ఎండ్స్ (ప్రతి వైపు)' }, kind: 'number', unit: 'ends', min: 4, max: 24, step: 1, default: 12, integer: true },
    ],
    config: { warpTakeUp: 0.07, weftTakeUp: 0.04, zariTex: 22, coverageParam: 0 },
    gradeIds: ['cotton-60s', 'cotton-80s', 'cotton-100s'],
    defaultGradeId: 'cotton-80s',
    defaultUnit: 'm',
    finishingDays: 2,
  },
  {
    id: 'kalamkari-dupatta',
    domain: 'textile',
    geometry: 'textile-piece',
    code: 'KD',
    name: { en: 'Kalamkari Dupatta', te: 'కలంకారీ దుపట్టా' },
    description: {
      en: 'Cotton dupatta with hand-drawn kalam or block-printed natural-dye motifs.',
      te: 'చేతి కలం లేదా బ్లాక్ ప్రింట్ సహజ రంగు మోటిఫ్‌లతో నూలు దుపట్టా.',
    },
    standard: 'Ne · EPI · PPI',
    params: [
      { key: 'widthMm', label: { en: 'Fabric width', te: 'వస్త్రం వెడల్పు' }, kind: 'length', unit: 'mm', min: 700, max: 1100, step: 10, default: 900 },
      { key: 'lengthMm', label: { en: 'Finished length', te: 'పూర్తి పొడవు' }, kind: 'length', unit: 'mm', min: 2000, max: 2800, step: 50, default: 2500 },
      { key: 'epi', label: { en: 'EPI (ends per inch)', te: 'EPI (అంగుళానికి ఎండ్స్)' }, kind: 'number', unit: 'ends/in', min: 40, max: 90, step: 1, default: 60, integer: true },
      { key: 'ppi', label: { en: 'PPI (picks per inch)', te: 'PPI (అంగుళానికి పిక్స్)' }, kind: 'number', unit: 'picks/in', min: 36, max: 80, step: 1, default: 56, integer: true },
      { key: 'coverage', label: { en: 'Decorated area', te: 'అలంకరించిన భాగం' }, kind: 'number', unit: '%', min: 10, max: 100, step: 5, default: 60, integer: true },
      { key: 'technique', label: { en: 'Technique', te: 'పద్ధతి' }, kind: 'select', unit: '', min: 1, max: 2, step: 1, default: 2, options: [{ value: 1, label: 'Block print' }, { value: 2, label: 'Hand-drawn kalam' }] },
    ],
    config: { warpTakeUp: 0.06, weftTakeUp: 0.04, zariTex: 22, selvedgeEnds: 8, coverageParam: 1 },
    gradeIds: ['cotton-40s', 'cotton-60s'],
    defaultGradeId: 'cotton-40s',
    defaultUnit: 'm',
    finishingDays: 4,
  },
  {
    id: 'handloom-bedspread',
    domain: 'textile',
    geometry: 'textile-piece',
    code: 'BS',
    name: { en: 'Handloom Bedspread (optional Kalamkari)', te: 'చేనేత బెడ్‌స్ప్రెడ్ (కలంకారీ ఐచ్ఛికం)' },
    description: {
      en: 'Heavier cotton bedspread; set decorated area above 0 % for Kalamkari work.',
      te: 'మందమైన నూలు బెడ్‌స్ప్రెడ్; కలంకారీకి అలంకరణ % పెంచండి.',
    },
    standard: 'Ne · EPI · PPI',
    params: [
      { key: 'widthMm', label: { en: 'Fabric width', te: 'వస్త్రం వెడల్పు' }, kind: 'length', unit: 'mm', min: 1400, max: 2000, step: 10, default: 1500 },
      { key: 'lengthMm', label: { en: 'Finished length', te: 'పూర్తి పొడవు' }, kind: 'length', unit: 'mm', min: 2000, max: 2800, step: 50, default: 2250 },
      { key: 'epi', label: { en: 'EPI (ends per inch)', te: 'EPI (అంగుళానికి ఎండ్స్)' }, kind: 'number', unit: 'ends/in', min: 30, max: 70, step: 1, default: 48, integer: true },
      { key: 'ppi', label: { en: 'PPI (picks per inch)', te: 'PPI (అంగుళానికి పిక్స్)' }, kind: 'number', unit: 'picks/in', min: 28, max: 60, step: 1, default: 44, integer: true },
      { key: 'coverage', label: { en: 'Decorated area', te: 'అలంకరించిన భాగం' }, kind: 'number', unit: '%', min: 0, max: 100, step: 5, default: 0, integer: true },
      { key: 'technique', label: { en: 'Technique', te: 'పద్ధతి' }, kind: 'select', unit: '', min: 1, max: 2, step: 1, default: 1, options: [{ value: 1, label: 'Block print' }, { value: 2, label: 'Hand-drawn kalam' }] },
    ],
    config: { warpTakeUp: 0.06, weftTakeUp: 0.04, zariTex: 22, selvedgeEnds: 10, coverageParam: 1 },
    gradeIds: ['cotton-20s', 'cotton-40s'],
    defaultGradeId: 'cotton-20s',
    defaultUnit: 'm',
    finishingDays: 3,
  },
];

export const TEMPLATE_BY_ID: Record<string, ProductTemplate> = Object.fromEntries(
  TEMPLATES.map((t) => [t.id, t]),
);
export const CLUSTER_BY_ID: Record<string, Cluster> = Object.fromEntries(
  CLUSTERS.map((c) => [c.id, c]),
);

export const DOMAIN_META: Record<DomainId, { label: LocalizedText; code: string; qtyUnit: 'kg' | 'CFT' }> = {
  steel: { label: { en: 'MS Structural & Sheet-Metal', te: 'MS నిర్మాణ & షీట్-మెటల్' }, code: 'STL', qtyUnit: 'kg' },
  timber: { label: { en: 'Teak & Sal Joinery', te: 'టేకు & సాల్ జాయినరీ' }, code: 'TMB', qtyUnit: 'CFT' },
  textile: { label: { en: 'Handloom & Kalamkari', te: 'చేనేత & కలంకారీ' }, code: 'TXT', qtyUnit: 'kg' },
};

export const UNIT_OPTIONS: LengthUnit[] = ['mm', 'ft', 'm'];

/* ------------------------------------------------------------------ */
/* Default rate card                                                    */
/* ------------------------------------------------------------------ */

export const RATE_CARD_VERSION = 1;

export function defaultRateCard(): RateCard {
  const wastage = { steel: {}, timber: {}, textile: {} } as RateCard['wastage'];
  for (const w of WASTAGE_FACTORS) wastage[w.domain][w.id] = w.defaultValue;
  return {
    version: RATE_CARD_VERSION,
    materialRates: Object.fromEntries(MATERIALS.map((m) => [m.id, m.defaultRate])),
    wastage,
    consumableRates: Object.fromEntries(CONSUMABLES.map((c) => [c.id, c.defaultRate])),
    labourRates: { ...DEFAULT_LABOUR_RATES },
    overheadPct: { steel: 0.1, timber: 0.1, textile: 0.06 },
    stock: Object.fromEntries(
      (Object.keys(STOCK_CLASS_META) as StockClassId[]).map((k) => [k, { ...STOCK_CLASS_META[k].defaults }]),
    ) as Record<StockClassId, StockConfig>,
    marginFloorPct: 0.1,
    thumbRulePct: 0.22,
  };
}
