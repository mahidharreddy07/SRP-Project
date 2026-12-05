/**
 * Minimal bilingual layer. In "తెలుగు-Assisted" mode every label renders Telugu first with the
 * English term kept alongside, so owners can cross-check technical vocabulary.
 */
import { createContext, useContext, type ReactNode } from 'react';
import type { Lang, LocalizedText } from '../types/workshop';

const S = {
  // Navigation
  'nav.estimator': { en: 'Estimator', te: 'అంచనా' },
  'nav.rates': { en: 'Rate Card', te: 'రేట్ కార్డ్' },
  'nav.ledger': { en: 'Floor Ledger', te: 'ఫ్లోర్ లెడ్జర్' },
  // Telemetry
  'tele.yield': { en: 'Stock Yield', te: 'స్టాక్ దిగుబడి' },
  'tele.scrap': { en: 'Scrap Loss', te: 'వ్యర్థ నష్టం' },
  'tele.quote': { en: 'Recommended Quote', te: 'సిఫార్సు ధర' },
  'tele.lead': { en: 'Est. Lead Time', te: 'అంచనా సమయం' },
  'tele.yield.sub': { en: 'of consumed stock', te: 'వాడిన స్టాక్‌లో' },
  'tele.scrap.sub': { en: 'kerf + trim + scrap', te: 'కెర్ఫ్ + చివరలు + వ్యర్థం' },
  'tele.quote.sub': { en: 'ex-GST', te: 'GST లేకుండా' },
  'tele.lead.sub': { en: 'labour-hours', te: 'శ్రమ గంటలు' },
  'lang.toggle': { en: 'English / తెలుగు-Assisted', te: 'English / తెలుగు-Assisted' },
  // Viewport
  'view.cad': { en: 'CAD Blueprint', te: 'CAD బ్లూప్రింట్' },
  'view.nest': { en: 'Nesting Plan', te: 'కటింగ్ ప్లాన్' },
  'view.title': { en: 'Drawing', te: 'డ్రాయింగ్' },
  'nest.stock': { en: 'Stock pieces', te: 'స్టాక్ ముక్కలు' },
  'nest.yield': { en: 'Yield (off-cuts reused)', te: 'దిగుబడి (మిగులు వాడితే)' },
  'nest.rawYield': { en: 'Yield (all stock)', te: 'దిగుబడి (మొత్తం స్టాక్)' },
  'nest.kerf': { en: 'Kerf loss', te: 'కెర్ఫ్ నష్టం' },
  'nest.trim': { en: 'End trim', te: 'చివరి కోత' },
  'nest.reusable': { en: 'Reusable off-cuts', te: 'మళ్లీ వాడగల మిగులు' },
  'nest.scrapOff': { en: 'Scrap off-cuts', te: 'వ్యర్థ మిగులు' },
  'nest.bound': { en: 'Theoretical minimum', te: 'సిద్ధాంత కనిష్ఠం' },
  'nest.legend.kerf': { en: 'Kerf / gap', te: 'కెర్ఫ్ / ఖాళీ' },
  'nest.legend.trim': { en: 'End trim', te: 'చివరి కోత' },
  'nest.legend.reuse': { en: 'Reusable off-cut', te: 'వాడగల మిగులు' },
  'nest.legend.scrap': { en: 'Scrap', te: 'వ్యర్థం' },
  'nest.savings': { en: 'Savings vs manual thumb-rule', te: 'చేతి లెక్కతో పోలిస్తే పొదుపు' },
  'nest.manualStock': { en: 'Thumb-rule material', te: 'థంబ్-రూల్ సామగ్రి' },
  'nest.allowance': { en: 'Rate-card allowance', te: 'రేట్ కార్డ్ అలవెన్స్' },
  'nest.actual': { en: 'Nested actual use', te: 'నెస్టింగ్ వాస్తవ వినియోగం' },
  'nest.offcutCredit': { en: 'Off-cut inventory kept', te: 'ఉంచిన మిగులు విలువ' },
  'nest.scrapValue': { en: 'Scrap value lost', te: 'కోల్పోయిన వ్యర్థ విలువ' },
  'nest.cutlist': { en: 'Cut list', te: 'కట్ లిస్ట్' },
  'nest.bar': { en: 'Bar', te: 'బార్' },
  'title.drawing': { en: 'Drawing no.', te: 'డ్రాయింగ్ సంఖ్య' },
  'title.title': { en: 'Title', te: 'శీర్షిక' },
  'title.size': { en: 'Overall size', te: 'మొత్తం కొలత' },
  'title.material': { en: 'Material', te: 'మెటీరియల్' },
  'title.std': { en: 'Standard', te: 'ప్రమాణం' },
  'title.qty': { en: 'Net qty', te: 'నికర పరిమాణం' },
  'title.scale': { en: 'Scale (screen)', te: 'స్కేల్ (స్క్రీన్)' },
  'title.units': { en: 'Units', te: 'యూనిట్లు' },
  'title.tol': { en: 'Tolerance', te: 'సహన పరిమితి' },
  'title.date': { en: 'Date', te: 'తేదీ' },
  'title.by': { en: 'Drawn by', te: 'గీసినవారు' },
  // Configurator
  'cfg.title': { en: 'Configurator', te: 'కాన్ఫిగరేటర్' },
  'cfg.cluster': { en: 'Workshop cluster', te: 'వర్క్‌షాప్ క్లస్టర్' },
  'cfg.template': { en: 'Product template', te: 'ఉత్పత్తి నమూనా' },
  'cfg.dims': { en: 'Dimensions & parameters', te: 'కొలతలు & పారామితులు' },
  'cfg.unit': { en: 'Dimension unit', te: 'కొలత యూనిట్' },
  'cfg.grade': { en: 'Material grade', te: 'మెటీరియల్ గ్రేడ్' },
  'cfg.qty': { en: 'Quantity', te: 'సంఖ్య' },
  'cfg.margin': { en: 'Margin target', te: 'లాభ లక్ష్యం' },
  'cfg.derived': { en: 'Derived figures', te: 'లెక్కించిన విలువలు' },
  'cfg.range': { en: 'Allowed', te: 'అనుమతి' },
  'cfg.crew': { en: 'Crew', te: 'సిబ్బంది' },
  'cfg.queue': { en: 'Queue', te: 'వరుస' },
  // Cost
  'cost.title': { en: 'Itemised cost', te: 'ఖర్చు వివరాలు' },
  'cost.material': { en: 'Material', te: 'సామగ్రి' },
  'cost.consumables': { en: 'Consumables', te: 'వినియోగ సామగ్రి' },
  'cost.labour': { en: 'Labour', te: 'కూలీ' },
  'cost.direct': { en: 'Direct cost', te: 'ప్రత్యక్ష ఖర్చు' },
  'cost.overhead': { en: 'Overhead', te: 'ఓవర్‌హెడ్' },
  'cost.breakeven': { en: 'Break-even', te: 'నష్టం లేని ధర' },
  'cost.floor': { en: 'Floor price (min margin)', te: 'కనిష్ఠ ధర (కనీస లాభం)' },
  'cost.quote': { en: 'Recommended quote', te: 'సిఫార్సు ధర' },
  'cost.perUnit': { en: 'Per unit', te: 'ఒక్కొక్కటికి' },
  'cost.margin': { en: 'Realised margin', te: 'సాధించిన లాభం' },
  'cost.profit': { en: 'Profit', te: 'లాభం' },
  'cost.maxdisc': { en: 'Max discount to floor', te: 'కనిష్ఠ ధర వరకు తగ్గింపు' },
  'cost.manual': { en: 'vs 22% manual thumb-rule', te: '22% చేతి లెక్కతో పోలిస్తే' },
  'cost.manualQuote': { en: 'Thumb-rule quote', te: 'థంబ్-రూల్ ధర' },
  'cost.cheaper': { en: 'Engine quote is lower by', te: 'ఇంజిన్ ధర తక్కువ' },
  'cost.dearer': { en: 'Thumb-rule under-quotes by', te: 'థంబ్-రూల్ తక్కువ వేస్తోంది' },
  'cost.same': { en: 'Same as thumb-rule', te: 'థంబ్-రూల్‌తో సమానం' },
  'cost.net': { en: 'Net', te: 'నికర' },
  'cost.gross': { en: 'Gross', te: 'స్థూల' },
  'cost.rate': { en: 'Rate', te: 'రేటు' },
  'cost.amount': { en: 'Amount', te: 'మొత్తం' },
  'cost.hours': { en: 'hrs', te: 'గం' },
  'cost.wastage': { en: 'Wastage w', te: 'వ్యర్థ శాతం w' },
  // Actions & customer
  'act.save': { en: 'Save to Floor Ledger', te: 'ఫ్లోర్ లెడ్జర్‌లో సేవ్' },
  'act.csv': { en: 'Export BOM CSV', te: 'BOM CSV ఎగుమతి' },
  'act.jobcard': { en: 'Job Card', te: 'జాబ్ కార్డ్' },
  'act.print': { en: 'Print', te: 'ప్రింట్' },
  'act.copy': { en: 'Copy', te: 'కాపీ' },
  'act.copied': { en: 'Copied', te: 'కాపీ అయింది' },
  'act.close': { en: 'Close', te: 'మూసివేయి' },
  'act.saved': { en: 'Saved to ledger as', te: 'లెడ్జర్‌లో సేవ్ అయింది:' },
  'act.reset': { en: 'Reset to defaults', te: 'డిఫాల్ట్‌కు రీసెట్' },
  'cust.name': { en: 'Customer name', te: 'కస్టమర్ పేరు' },
  'cust.phone': { en: 'Phone (10 digits)', te: 'ఫోన్ (10 అంకెలు)' },
  'cust.notes': { en: 'Notes', te: 'గమనికలు' },
  'cust.title': { en: 'Customer & order', te: 'కస్టమర్ & ఆర్డర్' },
  // Ledger
  'ledger.title': { en: 'Floor Ledger', te: 'ఫ్లోర్ లెడ్జర్' },
  'ledger.all': { en: 'All', te: 'అన్నీ' },
  'ledger.advance': { en: 'Advance', te: 'ముందుకు' },
  'ledger.back': { en: 'Step back', te: 'వెనక్కి' },
  'ledger.delete': { en: 'Delete', te: 'తొలగించు' },
  'ledger.card': { en: 'Job card', te: 'జాబ్ కార్డ్' },
  'ledger.export': { en: 'Export CSV', te: 'CSV ఎగుమతి' },
  'ledger.sample': { en: 'Load sample orders', te: 'నమూనా ఆర్డర్లు చేర్చు' },
  'ledger.clear': { en: 'Clear all', te: 'అన్నీ తొలగించు' },
  'ledger.empty': { en: 'No orders yet. Build a quote in the Estimator and save it here.', te: 'ఇంకా ఆర్డర్లు లేవు. అంచనాలో ధర తయారుచేసి ఇక్కడ సేవ్ చేయండి.' },
  'ledger.emptyFilter': { en: 'No orders in this status.', te: 'ఈ స్థితిలో ఆర్డర్లు లేవు.' },
  'ledger.kpi.total': { en: 'Orders', te: 'ఆర్డర్లు' },
  'ledger.kpi.open': { en: 'Open pipeline', te: 'పెండింగ్ విలువ' },
  'ledger.kpi.confirmed': { en: 'Confirmed value', te: 'ఖరారు విలువ' },
  'ledger.kpi.ready': { en: 'Ready for pickup', te: 'తీసుకెళ్లడానికి సిద్ధం' },
  'ledger.kpi.overdue': { en: 'Overdue', te: 'ఆలస్యం' },
  'ledger.kpi.margin': { en: 'Avg. margin', te: 'సగటు లాభం' },
  'ledger.due': { en: 'Due', te: 'గడువు' },
  'ledger.confirmDelete': { en: 'Delete this order?', te: 'ఈ ఆర్డర్ తొలగించాలా?' },
  'ledger.confirmClear': { en: 'Delete ALL orders? This cannot be undone.', te: 'అన్ని ఆర్డర్లు తొలగించాలా? ఇది వెనక్కి తీసుకోలేరు.' },
  'status.Inquiry Received': { en: 'Inquiry Received', te: 'విచారణ అందింది' },
  'status.Quote Confirmed': { en: 'Quote Confirmed', te: 'కోట్ ఖరారు' },
  'status.In Progress': { en: 'In Progress', te: 'పని జరుగుతోంది' },
  'status.Ready for Pickup': { en: 'Ready for Pickup', te: 'తీసుకెళ్లడానికి సిద్ధం' },
  // Rate card
  'rate.title': { en: 'Artisan Rate Card', te: 'కళాకారుల రేట్ కార్డ్' },
  'rate.intro': { en: 'Edit the numbers your workshop actually pays. Every change recalculates the quote instantly and is saved on this device.', te: 'మీ వర్క్‌షాప్ నిజంగా చెల్లించే ధరలు నమోదు చేయండి. ప్రతి మార్పు వెంటనే ధరను లెక్కిస్తుంది, ఈ పరికరంలో సేవ్ అవుతుంది.' },
  'rate.materials': { en: 'Material rates', te: 'మెటీరియల్ ధరలు' },
  'rate.wastage': { en: 'Wastage factors', te: 'వ్యర్థ కారకాలు' },
  'rate.consumables': { en: 'Consumables', te: 'వినియోగ సామగ్రి' },
  'rate.labour': { en: 'Labour rates (₹/hr)', te: 'కూలీ రేట్లు (₹/గం)' },
  'rate.overhead': { en: 'Overhead (% of direct cost)', te: 'ఓవర్‌హెడ్ (ప్రత్యక్ష ఖర్చులో %)' },
  'rate.stock': { en: 'Standard stock & cutting', te: 'ప్రామాణిక స్టాక్ & కటింగ్' },
  'rate.global': { en: 'Margin guardrails', te: 'లాభ పరిమితులు' },
  'rate.floor': { en: 'Margin floor (%)', te: 'కనీస లాభం (%)' },
  'rate.thumb': { en: 'Manual thumb-rule wastage (%)', te: 'చేతి లెక్క వ్యర్థం (%)' },
  'rate.stockLen': { en: 'Stock length (mm)', te: 'స్టాక్ పొడవు (mm)' },
  'rate.kerf': { en: 'Kerf / gap (mm)', te: 'కెర్ఫ్ / ఖాళీ (mm)' },
  'rate.trim': { en: 'End trim (mm)', te: 'చివరి కోత (mm)' },
  'rate.minReuse': { en: 'Min reusable off-cut (mm)', te: 'వాడగల కనిష్ఠ మిగులు (mm)' },
  'rate.totalW': { en: 'Total wastage w', te: 'మొత్తం వ్యర్థం w' },
  'rate.modified': { en: 'Changed from default', te: 'డిఫాల్ట్ నుండి మార్చబడింది' },
  'rate.resetConfirm': { en: 'Reset the entire rate card to the built-in defaults?', te: 'రేట్ కార్డ్ మొత్తాన్ని డిఫాల్ట్‌కు రీసెట్ చేయాలా?' },
  'rate.fair': { en: 'Below the ₹80/hr fair-wage reference', te: '₹80/గం న్యాయమైన వేతన సూచన కంటే తక్కువ' },
  'rate.illustrative': { en: 'Starting values are illustrative — replace them with your own bills and wage slips.', te: 'ప్రారంభ విలువలు నమూనా మాత్రమే — మీ బిల్లులు, వేతనాలతో మార్చండి.' },
  // Validation / misc
  'val.number': { en: 'Enter a number', te: 'సంఖ్య నమోదు చేయండి' },
  'val.integer': { en: 'Whole number only', te: 'పూర్ణ సంఖ్య మాత్రమే' },
  'issues.title': { en: 'Checks', te: 'తనిఖీలు' },
  'foot.srp': { en: 'Socially Relevant Project · NSS Unit · ABC Institute', te: 'సామాజిక ప్రాధాన్య ప్రాజెక్ట్ · NSS యూనిట్ · ABC ఇన్‌స్టిట్యూట్' },
  'foot.theme': { en: 'Theme: Artisans, Industries and Livelihood', te: 'థీమ్: కళాకారులు, పరిశ్రమలు & జీవనోపాధి' },
  'foot.disclaimer': { en: 'Rates and norms are illustrative field-study defaults. Quotes are ex-GST estimates, not binding offers.', te: 'రేట్లు, ప్రమాణాలు నమూనా మాత్రమే. ధరలు GST లేకుండా అంచనాలు, తప్పనిసరి ఆఫర్లు కావు.' },
  'jc.title': { en: 'JOB CARD', te: 'జాబ్ కార్డ్' },
  'jc.cutlist': { en: 'Cut list', te: 'కట్ లిస్ట్' },
  'jc.bom': { en: 'Bill of materials', te: 'మెటీరియల్ జాబితా' },
  'jc.ops': { en: 'Operations', te: 'పనులు' },
  'jc.sign': { en: 'Customer signature', te: 'కస్టమర్ సంతకం' },
  'jc.signShop': { en: 'Workshop signature', te: 'వర్క్‌షాప్ సంతకం' },
  'jc.advance': { en: 'Advance received (₹)', te: 'అడ్వాన్స్ (₹)' },
} satisfies Record<string, LocalizedText>;

export type TKey = keyof typeof S;
export const STR: Record<TKey, LocalizedText> = S;

export const LangContext = createContext<Lang>('en');
export const useLang = () => useContext(LangContext);

/** Plain-string lookup (for aria-labels, placeholders, clipboard text). */
export function tx(lang: Lang, key: TKey): string {
  const e = STR[key];
  return lang === 'te' ? `${e.te} (${e.en})` : e.en;
}

/** Bilingual inline label. */
export function Bi({ k, className = '' }: { k: TKey; className?: string }) {
  const lang = useLang();
  const e = STR[k];
  if (lang === 'en') return <span className={className}>{e.en}</span>;
  return (
    <span className={className}>
      {e.te}
      <span className="ml-1 text-[0.8em] font-normal normal-case tracking-normal opacity-60">· {e.en}</span>
    </span>
  );
}

/** Bilingual label from a LocalizedText object (template / cluster names). */
export function Loc({ text, className = '' }: { text: LocalizedText; className?: string }) {
  const lang = useLang();
  if (lang === 'en' || text.te === text.en) return <span className={className}>{text.en}</span>;
  return (
    <span className={className}>
      {text.te}
      <span className="ml-1 text-[0.8em] font-normal normal-case tracking-normal opacity-60">· {text.en}</span>
    </span>
  );
}

export function LangProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}
