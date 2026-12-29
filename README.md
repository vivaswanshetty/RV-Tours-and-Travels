# RV Tours & Travels — Interactive Trip Planner & Smart Vehicle Recommender

> **Production web application for RV Tours & Travels (Udupi, Karnataka), expanded during the KALNYX Build Challenge with a Full-India Interactive Trip Planner and a capacity-aware Smart Vehicle Recommendation System.**  
> Built with Next.js 16 (App Router + Turbopack), React 19, TypeScript, Tailwind CSS v4, Leaflet, OSRM routing, and Motion.

---

## Live Demo & Quick Links

| Resource | Link |
|---|---|
| **Live Production Website** | [https://rvtravelsudupi.com](https://rvtravelsudupi.com) |
| **Interactive Trip Planner** | [https://rvtravelsudupi.com/plan-trip](https://rvtravelsudupi.com/plan-trip) |
| **Smart Vehicle Recommender & Fleet** | [https://rvtravelsudupi.com/fleet](https://rvtravelsudupi.com/fleet) |
| **Direct Booking & Prefill Enquiry** | [https://rvtravelsudupi.com/contact](https://rvtravelsudupi.com/contact) |
| **Source Repository** | [github.com/vivaswanshetty/RV-Tours-and-Travels](https://github.com/vivaswanshetty/RV-Tours-and-Travels) |

---

## The Real-World Problem

**RV Tours & Travels** is a chauffeur-driven cab and tour operator in Udupi, Karnataka, run directly by proprietor **R Ramesh**. Customers booking airport drops (`IXE`), multi-temple circuits, or multi-day Karnataka road trips typically run into two practical issues before confirming a ride:

1. **Vehicle & Luggage Guesswork:** Most cab inquiry forms ask travelers to pick between a Sedan, Innova/Ertiga SUV, or Tempo Traveller without accounting for bag size, luggage volume, or seat trade-offs (for example, 4 travelers with large suitcases exceeding a sedan boot, or 6–7 passengers using the SUV 3rd row and needing a roof luggage carrier).
2. **Unstructured Multi-Stop Inquiries:** Planning custom coastal, ghat, or temple itineraries (`Udupi -> Kollur -> Murudeshwar -> Gokarna`) over text requires manual back-and-forth because passengers lack realistic per-leg driving durations, flexible non-Udupi pickup support, and a clean trip manifest to share.

During the **KALNYX Build Challenge**, the existing business website was extended into an interactive planning and vehicle-matching workflow grounded in the fleet's actual capacities and real WhatsApp dispatch flow.

---

## Existing Platform vs. New KALNYX Build Features

### Existing Website Foundation (Pre-Challenge)
- **Editorial Visual System:** *"Vintage Boarding Pass & Departure Manifest"* design (`Fraunces`, `JetBrains Mono`, `Work Sans`), perforated `TicketButton` CTAs, and responsive navigation across dedicated routes.
- **Core Service & Information Pages:** Overview (`/`), Regional Services (`/services`), Fleet Catalog (`/fleet`), Curated Packages (`/packages` with destination carousels), About (`/about`), FAQ (`/faq`), and legal pages (`/privacy-policy`, `/terms-and-conditions`, `/cancellation-policy`).
- **Booking Dispatch Foundation:** Enquiry form on `/contact`, client-side booking history (`localStorage`), server route `/api/contact` generating manifest IDs (`RV-YYYYMMDD-XXXX`), direct WhatsApp deep links, and SEO configuration (`sitemap.ts`, `robots.ts`, JSON-LD metadata).

### Newly Developed Features (KALNYX Build Challenge)

#### 1. Interactive Trip Planner (`/plan-trip`)
Implemented across [`TripPlannerStudio.tsx`](components/TripPlannerStudio.tsx), [`LeafletTripMap.tsx`](components/LeafletTripMap.tsx), and [`lib/trip-planner.ts`](lib/trip-planner.ts):
- **Flexible Starting Point & Ranked Autocomplete:** Any trip starts cleanly without pre-filled locks; customers pick flexible pickups via quick chips (`Udupi City`, `Manipal`, `Mangalore Airport (IXE)`, `Mangalore City`, `Kundapura`, `Bengaluru`, `Goa`), ranked autocomplete across `44` searchable Indian hubs/destinations, or custom free-text locations.
- **Curated Multi-Stop Catalog & Templates:** `19` categorized Karnataka/coastal stops (`temples`, `coastal`, `ghats`, `heritage`, `transit`), `4` quick-start circuit presets that preserve the user's chosen pickup point, and drag/arrow sequence reordering (`motion/react` `Reorder`).
- **Full-India Leaflet Map & Live Road Routing:**
  - Switchable Esri **Street Map**, **Terrain & Roads**, and **Satellite** layers (with OpenTopoMap fallback — zero API-key watermarks).
  - **Fit Route**, **Coastal**, **Karnataka**, and **India** viewport presets plus zoom-aware pin label collision decluttering.
  - Click pins to add/deselect stops, or toggle **Tap Map ON/OFF** to add coordinates via OpenStreetMap Nominatim reverse geocoding.
  - Queries OSRM (`router.project-osrm.org`) for driving geometry and per-leg distances/durations, falling back automatically to curated route estimates and Haversine calculations when offline or for unmapped custom stops.
- **Itinerary Manifest & One-Click Handoff:** Synchronizes Step 03 leg cards, live map headers, Step 06 Manifest, Google Maps route links, date pickers (`ModernDatePicker` / `ModernTimePicker`), `/contact?prefill=1` draft handoff, and structured WhatsApp messages (`buildTripItineraryWhatsAppUrl`).

#### 2. Smart Vehicle Recommendation System (`/fleet` & Step 05 in `/plan-trip`)
Implemented across [`lib/vehicle-recommender.ts`](lib/vehicle-recommender.ts) and [`VehicleRecommender.tsx`](components/VehicleRecommender.tsx):
- **Deterministic Capacity & Luggage Engine (`recommendVehicle`):** Evaluates guest count (`1–60`), bag count (`0–60`), luggage size weights (`small = 1.0`, `medium = 1.5`, `large = 2.2` units), and Western Ghats terrain (`hasGhatTerrain`) against configurable fleet limits:
  - **Comfort Sedan** (`Toyota Etios / Maruti Dzire`): up to `4` pax, `4.5` luggage units.
  - **Premium SUV / MUV** (`Toyota Innova Crysta / Ertiga`): up to `7` pax, modeling `5.0` interior boot units when 6–7 seats are active vs. `9.5` units with a roof luggage carrier.
  - **Tempo Traveller** (`Force Executive`): variant-aware tiers for `12-Seater Executive`, `17-Seater Executive`, and `20-Seater Coach` (up to `30.0` luggage units).
- **Transparent Rationale & Edge-Case Handling:** Surfaces why the recommended vehicle fits, alternative upgrade/budget tradeoffs, roof-carrier advisories for full SUV occupancy, and multi-vehicle convoy plans (e.g., `1 × 20-Seater Tempo Traveller + 1 × Comfort Sedan`) for groups exceeding 20 passengers.

---

## Pre-Submission Quality Audit & Bugs Fixed

Before final submission, the codebase underwent a root-cause audit resulting in commit `3e8cda3`:

| Issue Identified | Root Cause | Fix Implemented | Verified Result |
|---|---|---|---|
| **Segment durations/distances mismatched trip total** | `LeafletTripMap.tsx` passed OSRM aggregate totals while Step 03 rendered offline `VERIFIED_ROUTE_LEGS`; `formatDuration` also clamped every leg to `>= 10 min`, and independent rounding introduced 1 km / 1 min drift. | Parsed per-leg `route.legs` from OSRM, validated routes via `buildMappedRouteKey`, computed totals as exact sums of rounded legs, and lowered `formatDuration` floor to `1 min`. | On live OSRM `Udupi -> Kollur -> Murudeshwar -> Udupi`: legs **`72 km (1 hr 7 min)` + `61 km (48 min)` + `102 km (1 hr 23 min)`** sum identically to **`235 km (3 hr 18 min)`** everywhere. |
| **12-seater Tempo Traveller displayed `4/20` seating** | `evaluateVehicle` and `VehicleRecommender.tsx` used `cfg.maxPassengers` (`20`) instead of the matched variant capacity (`12`, `17`, or `20`). | Added `getTempoVariant()` and `variantMaxPassengers` on `VehicleEvaluation`. | 4 pax + 10 large bags displays **`4/12`** (`33%`), 14 pax displays **`14/17`** (`82%`), 19 pax displays **`19/20`** (`95%`). |
| **`Mangalore City` pickup chip unresponsive** | `handleQuickPickupChip` ran text search (`"mangalore-city"` with hyphen), returning no match. | Switched non-curated chip lookup directly to `SEARCHABLE_INDIA_PLACES.find(...)`. | All `7` Popular Pickup chips resolve cleanly. |
| **Inverted date range allowed (`From > To`)** | Selecting a `Departure Date` later than an already-picked `Return Date` left `toDate` stale. | Cleared `toDate` automatically when `from > to` in `TripPlannerStudio.tsx` and `ContactSection.tsx`. | Prevents invalid date ranges in UI and WhatsApp messages. |
| **Broken `/contact?prefill=1` select values & blank optional submit errors** | `StickyQuoteTab.tsx` normalized strings didn't match `<select>` options; `/api/contact` returned HTTP `400` when optional Name/Phone were blank and logged `undefined` route fields. | Aligned `StickyQuoteTab.tsx` with `mapFleetIdToFormSelectValue` and `#serviceType` options; added graceful defaults for optional fields in `ContactSection.tsx` and `app/api/contact/route.ts`. | Blank optional submit returns HTTP `200` with clean confirmation copy and complete server logs. |
| **Date picker accessibility & ESLint errors (`9` -> `0`)** | `ModernDatePicker.tsx` nested `<span role="button">` inside `<button>` and updated state synchronously in `useEffect`; React 19 lint rules flagged purity/immutability/link issues. | Converted clear action to a sibling `<button type="button">`, synced calendar month on trigger toggle, and fixed `ContactSection.tsx`, `app/faq/page.tsx`, and `app/global-error.tsx`. | Repo ESLint passes with **`0` errors**. |

---

## Testing & Verification Evidence

All static, unit/regression, production build, and live HTTP/API/OSRM checks below were executed on commit `3e8cda3` with exit code `0`:

| Check | Command | Observed Outcome |
|---|---|---|
| **ESLint** | `npx eslint app/ components/ lib/` | **0 errors** (`58` pre-existing unused-import / GTM warnings) |
| **TypeScript** | `npx tsc --noEmit` | **Passed** |
| **Planner & Recommender Self-Checks** | `node scripts/check-trip-tools.mjs` | **Passed** — Tempo variant denominators (`4/12`, `14/17`, `19/20`), sub-10m `formatDuration`, leg sum invariant, pickup IDs, form select alignment, autocomplete ranking |
| **Media Asset Check** | `node scripts/check-package-carousel.mjs` | **Passed** — all `28` package image paths verified on disk |
| **Production Build** | `npm run build` | **Passed** — `Next.js 16.3.1 (Turbopack)` compiled all `19` static and dynamic routes |
| **HTTP Routes & Contact API** | Local `next start` (`localhost:3099`) | All `13` public routes returned **HTTP 200**; `POST /api/contact` with blank optional fields returned **HTTP 200** (`RV-20261229-2926`) |
| **Live OSRM Sync Check** | Live query to `router.project-osrm.org` | Verified 3-leg round trip (`72 + 61 + 102 = 235 km`, `67 + 48 + 83 = 198 min = 3 hr 18 min`) |

*Verification scope note: Automated Chrome DevTools browser interaction (visual screenshot inspection, live DOM clicks, and `390×844` mobile layout checks) could not run in the final automated pass because Google Chrome remote debugging (`DevToolsActivePort`) was unavailable on the test machine.*

---

## Tech Stack & Project Structure

| Layer | Technology |
|---|---|
| **Framework** | Next.js `16.3.1` (App Router + Turbopack), React `19.2.8` |
| **Language & Styling** | TypeScript `5`, Tailwind CSS `4`, CSS Liquid Glass surfaces (`app/globals.css`) |
| **Mapping & Routing** | Leaflet `1.9.4`, Esri World Street/Topo/Imagery tiles, OSRM Driving API, Nominatim Reverse Geocoding |
| **Animation & Icons** | Motion `12.4.7`, Lucide React `1.16.0` |
| **Validation & Analytics** | Node `assert` regression scripts (`scripts/`), Sharp `0.35.3`, `@vercel/analytics` |

```
├── app/
│   ├── api/contact/route.ts         # Booking enquiry API + fallback manifest logging
│   ├── plan-trip/page.tsx           # Interactive Trip Planner page
│   ├── fleet/page.tsx               # Fleet catalog + standalone Find Your Perfect Ride
│   ├── packages/page.tsx            # Curated tour packages + carousels
│   ├── services/, about/, contact/, faq/
│   └── cancellation-policy/, privacy-policy/, terms-and-conditions/
├── components/
│   ├── TripPlannerStudio.tsx        # Multi-step route builder, presets, dates & WhatsApp manifest
│   ├── LeafletTripMap.tsx           # Interactive map, OSRM per-leg routing & tap-to-add pins
│   ├── TripMapCanvas.tsx            # Client-only dynamic wrapper for Leaflet map
│   ├── VehicleRecommender.tsx       # Interactive Find Your Perfect Ride UI
│   ├── ContactSection.tsx           # Enquiry form, prefill hydration & local history
│   ├── StickyQuoteTab.tsx           # Event bridge handling prefill drafts & /plan-trip redirect
│   └── ModernDatePicker.tsx         # Accessible date & time popover controls
├── lib/
│   ├── constants.ts                 # Business info, fleet specs, services & tour packages
│   ├── trip-planner.ts              # 19 curated stops, 44 searchable hubs, summaries & URL builders
│   └── vehicle-recommender.ts       # Capacity rules, luggage weighting & convoy scoring
└── scripts/
    ├── check-trip-tools.mjs         # Recommender, search & route math assertions
    └── check-package-carousel.mjs   # Package media asset integrity check
```

---

## AI Assistance Transparency

AI coding assistance (**Google Antigravity**) was used iteratively under developer direction to architect the trip-planner workflow, write the TypeScript fleet-scoring logic and Leaflet/OSRM integration, author regression assertions in `scripts/check-trip-tools.mjs`, diagnose the pre-submission audit bugs, and draft repository documentation. All business specifications, fleet capacities, routing constraints, and UI decisions were guided and reviewed directly for the **RV Tours & Travels** production site.

---

## Local Development

```bash
git clone https://github.com/vivaswanshetty/RV-Tours-and-Travels.git
cd RV-Tours-and-Travels
npm install
npm run dev
```

Run checks and production build:

```bash
npx eslint app/ components/ lib/
npx tsc --noEmit
node scripts/check-trip-tools.mjs
node scripts/check-package-carousel.mjs
npm run build
```

---

## Business Dispatch Details

- **Operator:** RV Tours & Travels (Proprietor: **R Ramesh**)
- **Base Station:** Udupi, Karnataka (`13.3409° N, 74.7421° E`)
- **Phone / WhatsApp:** `+91 98455 11169`
- **Email:** `rameshshetty0013@gmail.com`

© 2026 RV Tours & Travels. All rights reserved.
