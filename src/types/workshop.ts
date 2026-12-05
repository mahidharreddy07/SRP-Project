/**
 * KalaCraft // FabOS — core domain model.
 *
 * Conventions
 *  - All lengths are stored in millimetres (mm) internally; the UI converts to ft / m for display.
 *  - Money is Indian Rupees (₹), ex-GST.
 *  - Material quantities: steel & yarn in kg, timber in CFT (cubic feet).
 */

export type DomainId = 'steel' | 'timber' | 'textile';
export type Lang = 'en' | 'te';
export type LengthUnit = 'mm' | 'ft' | 'm';

export interface LocalizedText {
  en: string;
  te: string;
}

/* ------------------------------------------------------------------ */
/* Clusters & templates                                                 */
/* ------------------------------------------------------------------ */

export interface Cluster {
  id: string;
  domain: DomainId;
  name: LocalizedText;
  location: string;
  blurb: LocalizedText;
  /** Reference standards shown in the UI / title block. */
  standards: string[];
  /** Skilled workers working a job in parallel. */
  crewSize: number;
  /** Typical order backlog before a new job can start (days). */
  queueDays: number;
  templateIds: string[];
}

export type ParamKind = 'length' | 'number' | 'select';

export interface ParamOption {
  value: number;
  label: string;
}

export interface ParamDef {
  key: string;
  label: LocalizedText;
  kind: ParamKind;
  /** Canonical unit: mm for `length`; free text (e.g. "ends/in") for `number`. */
  unit: string;
  min: number;
  max: number;
  step: number;
  default: number;
  integer?: boolean;
  options?: ParamOption[];
  hint?: LocalizedText;
}

export type GeometryKind =
  | 'steel-leaf'
  | 'steel-channel'
  | 'timber-frame'
  | 'timber-shutter'
  | 'textile-piece';

export interface ProductTemplate {
  id: string;
  domain: DomainId;
  geometry: GeometryKind;
  /** Short drawing code used in the title-block drawing number. */
  code: string;
  name: LocalizedText;
  description: LocalizedText;
  standard: string;
  params: ParamDef[];
  /** Fixed geometric constants (e.g. number of leaves). */
  config: Record<string, number>;
  gradeIds: string[];
  defaultGradeId: string;
  defaultUnit: LengthUnit;
  /** Curing / drying / finishing days that do not scale with crew size. */
  finishingDays: number;
}

export type ParamValues = Record<string, number>;

/* ------------------------------------------------------------------ */
/* Materials, consumables & rate card                                   */
/* ------------------------------------------------------------------ */

export type QtyUnit = 'kg' | 'CFT';

export interface MaterialDef {
  id: string;
  domain: DomainId;
  name: LocalizedText;
  spec: string;
  unit: QtyUnit;
  defaultRate: number;
  /** True when it is offered as the "material grade" selector. */
  selectable: boolean;
  /** English cotton count (Ne) for yarn grades. */
  ne?: number;
}

export type DriverKey =
  | 'joints'
  | 'cuts'
  | 'paintM2'
  | 'hardwareSets'
  | 'bends'
  | 'joinery'
  | 'polishSqft'
  | 'pieces'
  | 'kgYarn'
  | 'finishedMetres'
  | 'printM2';

export interface ConsumableDef {
  id: string;
  domain: DomainId;
  name: LocalizedText;
  driver: DriverKey;
  /** Human readable basis, e.g. "per weld joint". */
  basisLabel: string;
  defaultRate: number;
}

export interface WastageFactorDef {
  id: string;
  domain: DomainId;
  name: LocalizedText;
  defaultValue: number; // fraction, 0.03 = 3 %
}

export type StockClassId = 'steel-section' | 'steel-bar' | 'steel-sheet' | 'timber' | 'warp';

export interface StockConfig {
  /** Standard stock length (mm): bar / plank / sheet / warp beam. */
  lengthMm: number;
  /** Saw / cut kerf (mm) lost at every cut. For warp: gap between pieces. */
  kerfMm: number;
  /** Unusable end trim per stock piece (mm). For warp: loom thrum. */
  endTrimMm: number;
  /** Off-cuts at least this long are kept as reusable inventory (mm). */
  minReusableMm: number;
}

export interface RateCard {
  version: number;
  /** material id -> ₹ per kg / CFT */
  materialRates: Record<string, number>;
  /** domain -> wastage factor id -> fraction */
  wastage: Record<DomainId, Record<string, number>>;
  /** consumable id -> ₹ per driver unit */
  consumableRates: Record<string, number>;
  /** cluster id -> ₹ per labour hour */
  labourRates: Record<string, number>;
  /** domain -> overhead as fraction of direct cost */
  overheadPct: Record<DomainId, number>;
  stock: Record<StockClassId, StockConfig>;
  /** Minimum acceptable gross margin on selling price (fraction). */
  marginFloorPct: number;
  /** Workshop's manual wastage thumb-rule (fraction). 0.22 = +22 %. */
  thumbRulePct: number;
}

/* ------------------------------------------------------------------ */
/* Template builder output (geometry, cut list, drivers)                */
/* ------------------------------------------------------------------ */

export interface StockGroup {
  id: string;
  label: string;
  spec: string;
  stockClass: StockClassId;
  materialId: string;
  unit: QtyUnit;
  /** kg per metre (steel, warp yarn) or CFT per metre (timber). */
  unitPerMetre: number;
}

export interface PartSpec {
  id: string;
  label: string;
  groupId: string;
  lengthMm: number;
  /** Quantity per single finished unit. */
  qty: number;
}

/** Non-nested material (weft yarn, zari ...). */
export interface LumpItem {
  id: string;
  label: string;
  spec: string;
  materialId: string;
  unit: QtyUnit;
  qtyPerUnit: number;
}

export interface LabourOp {
  id: string;
  label: LocalizedText;
  minutesPerUnit: number;
  minutesPerJob: number;
}

export interface DerivedFigure {
  key: string;
  label: LocalizedText;
  value: number | string;
  unit?: string;
  decimals?: number;
}

export interface Issue {
  level: 'error' | 'warn' | 'info';
  message: string;
}

/* Geometry for the SVG blueprint ---------------------------------- */

export type RectKind =
  | 'member'
  | 'bar'
  | 'horn'
  | 'panel'
  | 'cloth'
  | 'zari'
  | 'hole'
  | 'section'
  | 'finished'
  | 'blank';

export interface DrawRect {
  kind: RectKind;
  x: number;
  y: number;
  w: number;
  h: number;
  label?: string;
}

export interface DrawLine {
  kind: 'bend' | 'centre' | 'weave' | 'edge';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export type DimSide = 'top' | 'bottom' | 'left' | 'right';

export interface DimSpec {
  /** Measured points in drawing millimetres. Horizontal dims need equal y, vertical dims equal x. */
  a: [number, number];
  b: [number, number];
  side: DimSide;
  /** 0 = nearest to the part; higher values stack outward. */
  level: number;
  text: string;
  emphasis?: boolean;
}

export interface PitchMarks {
  y: number;
  xs: number[];
  label: string;
}

export interface DrawView {
  id: string;
  title: string;
  rects: DrawRect[];
  lines: DrawLine[];
  dims: DimSpec[];
  pitch?: PitchMarks;
  notes: string[];
  /** Extra shapes rendered but excluded from bounds (e.g. ground line). */
  maxHeightPx?: number;
}

export interface Geometry {
  views: DrawView[];
  overall: string;
}

export interface BuildResult {
  groups: StockGroup[];
  parts: PartSpec[];
  lumps: LumpItem[];
  /** Per-unit driver quantities that feed consumables. */
  drivers: Partial<Record<DriverKey, number>>;
  labour: LabourOp[];
  derived: DerivedFigure[];
  geometry: Geometry;
  issues: Issue[];
}

/* ------------------------------------------------------------------ */
/* Nesting                                                              */
/* ------------------------------------------------------------------ */

export interface NestPieceInput {
  id: string;
  label: string;
  lengthMm: number;
  qty: number;
}

export interface NestParams {
  stockLengthMm: number;
  kerfMm: number;
  endTrimMm: number;
  minReusableMm: number;
  /** Warp-style stock: the least-filled stock piece is cut to order (no off-cut). */
  cutToOrder?: boolean;
}

export type SegmentType = 'trim' | 'piece' | 'kerf' | 'reusable' | 'scrap';

export interface BarSegment {
  type: SegmentType;
  lengthMm: number;
  pieceId?: string;
  label?: string;
}

export interface NestedPiece {
  pieceId: string;
  label: string;
  lengthMm: number;
}

export interface StockBar {
  index: number;
  stockLengthMm: number;
  pieces: NestedPiece[];
  utilizedMm: number;
  kerfMm: number;
  trimMm: number;
  offcutMm: number;
  offcutClass: 'none' | 'reusable' | 'scrap';
  segments: BarSegment[];
}

export interface NestResult {
  bars: StockBar[];
  /** Pieces that cannot fit even a fresh stock piece. */
  oversized: NestedPiece[];
  barCount: number;
  lowerBoundBars: number;
  totalStockMm: number;
  utilizedMm: number;
  kerfMm: number;
  trimMm: number;
  reusableMm: number;
  reusableCount: number;
  scrapMm: number;
  /** utilised / total stock */
  rawYield: number;
  /** utilised / (total stock − reusable off-cuts): yield on stock actually consumed */
  effectiveYield: number;
}

export interface GroupNest {
  group: StockGroup;
  params: NestParams;
  result: NestResult;
  ratePerUnit: number;
  /** ₹ value of kerf + trim + scrap off-cuts. */
  scrapValue: number;
  /** ₹ value of reusable off-cuts kept as inventory. */
  reusableValue: number;
  purchasedQty: number;
  consumedQty: number;
}

/* ------------------------------------------------------------------ */
/* Quote                                                                */
/* ------------------------------------------------------------------ */

export interface MaterialLine {
  id: string;
  label: string;
  spec: string;
  unit: QtyUnit;
  qNet: number;
  wastePct: number;
  qGross: number;
  rate: number;
  amount: number;
}

export interface ConsumableLine {
  id: string;
  label: LocalizedText;
  basisLabel: string;
  qty: number;
  rate: number;
  amount: number;
}

export interface LabourLine {
  id: string;
  label: LocalizedText;
  hours: number;
}

export interface ManualComparison {
  thumbRulePct: number;
  materialCost: number;
  directCost: number;
  quote: number;
  /** manual quote − engine quote (positive = engine is cheaper for the customer) */
  quoteDelta: number;
  /** manual material − nested actual material consumption */
  nestingSavings: number;
}

export interface QuoteBreakdown {
  materialLines: MaterialLine[];
  consumableLines: ConsumableLine[];
  labourLines: LabourLine[];
  labourHours: number;
  labourRate: number;
  wastageTotal: number;
  materialCost: number;
  consumableCost: number;
  labourCost: number;
  directCost: number;
  overheadPct: number;
  overhead: number;
  /** Direct cost + overhead: the price at which the job earns zero profit. */
  breakEven: number;
  marginPct: number;
  marginFloorPct: number;
  /** Lowest price that still respects the margin floor. */
  floorPrice: number;
  quote: number;
  unitQuote: number;
  /** Realised gross margin on the rounded quote. */
  realisedMargin: number;
  profit: number;
  /** How far the quote can be discounted before hitting the margin floor (fraction of quote). */
  maxDiscountPct: number;
  manual: ManualComparison;
}

export interface Estimate {
  templateId: string;
  quantity: number;
  gradeId: string;
  params: ParamValues;
  build: BuildResult;
  nesting: GroupNest[];
  quote: QuoteBreakdown;
  /** Value-weighted yield on stock actually consumed. */
  stockYield: number;
  rawStockYield: number;
  scrapLoss: number;
  reusableCredit: number;
  nestedMaterialCost: number;
  leadTimeDays: number;
  labourHours: number;
  /** Nested consumption vs wastage allowance diagnostics */
  allowanceCheck: { shortfallValue: number; impliedWastePct: number; allowancePct: number };
  issues: Issue[];
}

/* ------------------------------------------------------------------ */
/* Floor ledger                                                         */
/* ------------------------------------------------------------------ */

export const ORDER_STATUSES = [
  'Inquiry Received',
  'Quote Confirmed',
  'In Progress',
  'Ready for Pickup',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface OrderInputs {
  clusterId: string;
  templateId: string;
  gradeId: string;
  quantity: number;
  marginPct: number;
  params: ParamValues;
}

export interface StatusEvent {
  status: OrderStatus;
  at: string; // ISO
}

export interface JobOrder {
  id: string;
  customer: string;
  phone: string;
  notes: string;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
  history: StatusEvent[];
  inputs: OrderInputs;
  templateName: LocalizedText;
  quotedTotal: number;
  quotedMargin: number;
  leadTimeDays: number;
  dueAt: string;
}

export interface LedgerState {
  nextSeq: number;
  orders: JobOrder[];
}

/* ------------------------------------------------------------------ */
/* App state                                                            */
/* ------------------------------------------------------------------ */

export interface ConfigState {
  clusterId: string;
  templateId: string;
  quantity: number;
  marginPct: number;
  dimUnit: LengthUnit;
  paramsByTemplate: Record<string, ParamValues>;
  gradeByTemplate: Record<string, string>;
}
