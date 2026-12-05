# KalaCraft // FabOS

Parametric CAD blueprint viewer · 1D stock-nesting optimiser · material cost estimator · floor job-order tracker
for small workshops and artisan clusters around **Tirupati, Andhra Pradesh**.

> Socially Relevant Project (SRP) — NSS Unit, ABC Institute
> Theme: *Artisans, Industries and Livelihood*

| Cluster type | What it covers |
|---|---|
| **MS structural & sheet-metal** (Renigunta, Tirupati) | Swing gates, window grills, GI sheet channels (hollow sections, square bar, sheet) |
| **Teak & sal joinery** (Chandragiri) | Door frames (chaukhat), window frames, panelled shutters |
| **Handloom & Kalamkari** (Venkatagiri, Srikalahasti) | Sarees, painted dupattas, bedspreads (warp / weft / zari yarn) |

The app runs entirely in the browser. There is **no server and no account**: rate cards, the current
configuration and the job ledger are stored in `localStorage` on the device, and everything can be
exported as CSV or printed as a job card.

> **All rates, labour norms and wastage factors shipped in the app are illustrative starting points
> for field study.** Replace them in the *Rate Card* tab with the prices the workshop actually pays.
> Quotes are ex-GST estimates, not binding offers.

---

## Run locally

```bash
npm install
npm run dev          # http://localhost:5173
```

Other scripts:

```bash
npm test             # vitest — nesting invariants, formulas and per-template estimates
npm run typecheck    # tsc --noEmit (strict)
npm run build        # typecheck + production build into dist/
npm run preview      # serve dist/ locally
```

Requires Node 20+ (tested on Node 22).

## Build and deploy (static hosting)

`npm run build` produces a fully static site in `dist/`. `vite.config.ts` sets `base: './'`, so the same
build works from a domain root **or** a sub-path such as `https://<user>.github.io/<repo>/`.
Fonts are bundled (no CDN), so the app also works offline once loaded.

**GitHub Pages** — push to `main`; the included workflow `.github/workflows/deploy.yml` builds and publishes.
In the repo go to *Settings → Pages → Source: GitHub Actions*.

**Netlify** — *Build command* `npm run build`, *Publish directory* `dist`.

**Vercel** — framework preset *Vite* (build `npm run build`, output `dist`).

Any other static host (S3, Nginx, a school server) only needs the contents of `dist/`.

---

## Using the app

1. **Estimator** — pick a cluster and a template, then edit dimensions. Units can be mm / ft / m
   (values are stored in mm). Inputs are validated against the template's allowed range and show the
   limit in the chosen unit. The blueprint, nesting plan and quote update live.
2. **Top telemetry bar** — Stock Yield %, Scrap Loss ₹, Recommended Quote ₹ and Lead Time; the
   **EN / తెలుగు-Assisted** toggle shows Telugu labels with the English technical term alongside.
3. **Configurator** — itemised cost, margin target, *Export BOM (CSV)*, *Job card* (printable / copyable)
   and *Save to Floor Ledger*.
4. **Rate Card** — edit material rates, wastage factors, consumables, labour ₹/hr per cluster, overhead,
   stock lengths / kerf / trim / minimum reusable off-cut, margin floor and the thumb-rule percentage.
   Every change recalculates immediately and is saved.
5. **Floor Ledger** — jobs flow *Inquiry Received → Quote Confirmed → In Progress → Ready for Pickup*
   with one-click advance, filters, overdue flags, KPIs and CSV export.

---

## Engineering formulas

All lengths are in **mm**; money is **₹ ex-GST**.

### Steel (IS 4923 hollow sections, IS 2062 bar, DIN 6935 bending)

| Quantity | Formula |
|---|---|
| Mass of a section | `m = A · L · ρ`, with ρ = **7850 kg/m³** |
| Square bar mass | `kg/m = s² × 10⁻⁶ × 7850` |
| Picket count at pitch `p` | `n = ⌊(W_clear − d) / p⌋ + 1`, where `W_clear = leaf width − 2 × tube` and `d` = bar size; the set is centred so both end margins are equal |
| Weld joints | every picket-to-rail contact plus frame corners (shown in *Derived figures*, drives welding labour) |
| Bend allowance | `BA = (π/180) · (R + K·T) · θ`, **K = 0.44** (mild steel, air bending), θ in degrees |
| Outside setback | `OSSB = (R + T) · tan(θ/2)` |
| Bend deduction | `BD = 2·OSSB − BA` |

Sheet-metal channels are laid out as a flat pattern: `flat = Σ legs (inside) + Σ BA`.
A child-safety warning is raised when the clear gap between pickets exceeds 100 mm.

### Timber (IS 1003 doors / windows, trade CFT)

| Quantity | Formula |
|---|---|
| Cubic feet | `CFT = (L/304.8) · (W/25.4) · (T/25.4) / 144` (L in ft, W and T in inches) |
| Stile length | `L_stile = H + 65 mm horn` (horns protect the mortise end from splitting during assembly) |
| Rail length | `L_rail = W_inner + 2 × 50 mm tenon` |
| Dressing | Nominal section is finished size + **6 mm** planer loss per dimension |
| Wastage | planer dressing 6 % + saw kerf 3 % + knots/defects 5 % (all editable) |

### Textile (handloom & Kalamkari)

| Quantity | Formula |
|---|---|
| Yarn mass | `W[kg] = L[m] × 0.5905 / (Ne × 1000)` (English cotton count) |
| Warp ends | `ends = EPI × width[in] + 2 × selvedge ends` |
| Picks | `picks = PPI × length[in]` |
| Warp yarn per piece | `ends × L × (1 + warp take-up)`, converted with the Ne formula above |
| Weft yarn per piece | `picks × width × (1 + weft take-up)` |
| Zari | `zari picks × border width × (1 + weft take-up) × tex / 10⁶` kg (borders capped at 50 % of the width) |
| Loom thrum | unwoven warp left on the beam; modelled as a trim loss in the warp stock |

### Quantity, cost and quote

```
Q_net    = net material quantity from geometry (kg, CFT, g of yarn …)
Q_gross  = Q_net · (1 + w)                       w = Σ domain wastage factors
Material = Q_gross · P                           P = rate per unit
Direct   = Material + C + T · R                  C = consumables, T = labour hours, R = ₹/hr (per cluster)
Overhead = Direct · overhead%
Break-even = Direct + Overhead
Quote    = Break-even / (1 − margin)             rounded up to ₹5 (< ₹1,000) or ₹10
Floor    = Break-even / (1 − margin floor)       default floor 10 %
```

The recommended quote never goes below the margin floor. If the chosen margin is under the floor the
UI flags it. A labour rate below the illustrative fair-wage reference (₹80/hr) also raises a warning.

### Thumb-rule comparison

The "manual" figure is the usual workshop shortcut: *net material × (1 + 22 %)*, plus the same
consumables and labour. The app shows how much stock and money the nested plan saves against it.
The 22 % is editable.

### 1D nesting (First-Fit Decreasing)

1. Expand the cut list into individual pieces and sort by length, longest first.
2. Place each piece in the first stock bar where `used + kerf + piece ≤ usable length`
   (usable = stock − end trim). Open a new bar if none fits.
3. A kerf is charged after every cut except the last piece when nothing remains.
4. For each bar the invariant holds exactly:
   `stock = end trim + utilised + kerf + off-cut`.
5. Off-cuts `≥ minimum reusable length` are **reusable** (kept in stock); shorter ones are **scrap**.
6. **Stock Yield %** = utilised ÷ (stock consumed − reusable off-cuts), value-weighted across stock classes.
7. **Scrap Loss ₹** = (kerf + trim + scrap off-cuts) priced at the stock rate.
8. The theoretical lower bound on bars (`⌈total piece length ÷ usable length⌉`) is shown next to the actual count.
9. For loom warp, stock is *cut to order*: the last beam is cut to exact length instead of being left as an off-cut.

---

## Project structure

```
src/
  types/workshop.ts                  Domain model (clusters, templates, rate card, estimate, ledger)
  data/presets.ts                    Clusters, materials, wastage, stock classes, 9 templates, constants
  data/i18n.tsx                      English / Telugu-Assisted strings and components
  utils/estimationEngine.ts          Q_net → Q_gross → cost → quote, thumb-rule comparison, input repair
  utils/nestingOptimizer.ts          FFD 1D bin packing with kerf / trim / reusable off-cut accounting
  utils/builders/{steel,timber,textile}.ts   Geometry + cut list + labour per template family
  utils/{units,format,csv,storage,ledger}.ts
  utils/engine.test.ts               Unit tests
  components/
    TopTelemetryBar.tsx              Yield, scrap loss, quote, lead time, language toggle
    CadAndNestingViewport.tsx        SVG blueprint + nesting plan (cad/DrawingView, NestingPlan, TitleBlock)
    ConfiguratorPanel.tsx            Inputs, itemised cost, CSV BOM, save to ledger
    JobCard.tsx                      Printable / copyable job card
    ArtisanRateCardModalOrTab.tsx    Rate card editor
    FloorLedger.tsx                  Job-order board and KPIs
```

Stack: React 19 · Vite · TypeScript (strict) · Tailwind CSS v4 · Vitest. React + Vite was chosen over Angular
so the whole app is a small static bundle that is easy for students to fork and extend.

## Known limitations

- Sheet-metal nesting is **1D** (strips cut along the length). Cross-width remainders of a sheet are not nested in 2D.
- Rates, labour norms and wastage are illustrative. Calibrate them with real bills and wage slips before using a quote commercially.
- Data lives in the browser's `localStorage`. Clearing site data erases it, so use *Export CSV* for backups.
- Telugu strings are *assisted*: they accompany the English technical terms and should be reviewed by a native speaker before wide release.
