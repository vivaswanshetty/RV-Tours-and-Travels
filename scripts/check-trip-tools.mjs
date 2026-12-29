import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  FLEET_CAPACITY_CONFIG,
  recommendVehicle,
} from "../lib/vehicle-recommender.ts";
import {
  TRIP_DESTINATIONS,
  SEARCHABLE_INDIA_PLACES,
  PRESET_ITINERARIES,
  calculateItinerarySummary,
  destinationToStop,
  createCustomStop,
  searchablePlaceToStop,
  searchIndianPlaces,
  buildTripItineraryWhatsAppUrl,
  buildGoogleMapsRouteUrl,
} from "../lib/trip-planner.ts";

// 1. Verify all fleet & destination images exist in public/
for (const cfg of Object.values(FLEET_CAPACITY_CONFIG)) {
  const diskPath = path.join("./public", cfg.imageSrc);
  assert.ok(fs.existsSync(diskPath), `Missing fleet image: ${diskPath}`);
}
for (const dest of TRIP_DESTINATIONS) {
  const diskPath = path.join("./public", dest.imageSrc);
  assert.ok(fs.existsSync(diskPath), `Missing destination image: ${diskPath}`);
}

// 2. Test Vehicle Recommender across standard & exceptional cases
const r1 = recommendVehicle({ passengers: 2, luggageCount: 0, luggageSize: "medium" });
assert.equal(r1.primary.vehicle.id, "sedan", "2 pax + 0 luggage should recommend Sedan");
assert.equal(r1.isExceptionalCase, false);

const r2 = recommendVehicle({ passengers: 2, luggageCount: 4, luggageSize: "large" });
assert.equal(
  r2.primary.vehicle.id,
  "suv",
  "2 pax + 4 large suitcases should overflow Sedan trunk and recommend SUV"
);

const r3 = recommendVehicle({ passengers: 4, luggageCount: 2, luggageSize: "large", hasGhatTerrain: true });
assert.equal(
  r3.primary.vehicle.id,
  "suv",
  "4 pax + 2 large bags on ghat roads should upgrade to SUV for comfort"
);

const r4 = recommendVehicle({ passengers: 6, luggageCount: 4, luggageSize: "large" });
assert.equal(
  r4.primary.vehicle.id,
  "tempo-traveller",
  "6 pax + 4 large suitcases (8.8 units > 7.0) should recommend Tempo Traveller for indoor safety"
);
assert.ok(
  r4.alternatives.some((a) => a.vehicle.id === "suv" && a.requiresRoofCarrier),
  "SUV with roof carrier should appear as alternative for 6 pax + 4 large bags"
);

const r5 = recommendVehicle({ passengers: 6, luggageCount: 3, luggageSize: "medium" });
assert.equal(r5.primary.vehicle.id, "suv", "6 pax + 3 medium bags (4.5 units) fits SUV boot");
assert.equal(r5.isExceptionalCase, false);

const r6 = recommendVehicle({ passengers: 14, luggageCount: 10, luggageSize: "medium" });
assert.equal(r6.primary.vehicle.id, "tempo-traveller");
assert.match(r6.primary.variantLabel, /17-Seater/);

// Exceptional case: > 20 passengers
const r7 = recommendVehicle({ passengers: 24, luggageCount: 18, luggageSize: "medium" });
assert.equal(r7.isExceptionalCase, true, "24 passengers should trigger exceptional fleet convoy case");
assert.ok(r7.convoySuggestion && r7.convoySuggestion.length > 0);

// Clamp zero/negative inputs gracefully
const r8 = recommendVehicle({ passengers: 0, luggageCount: -3, luggageSize: "small" });
assert.equal(r8.input.passengers, 1);
assert.equal(r8.input.luggageCount, 0);
assert.equal(r8.primary.vehicle.id, "sedan");

// 3. Test Trip Planner route distance & duration calculator
const preset = PRESET_ITINERARIES[0];
const destById = new Map(TRIP_DESTINATIONS.map((d) => [d.id, d]));
const presetStops = preset.stopIds.map((id, i) => destinationToStop(destById.get(id), String(i)));
const summary = calculateItinerarySummary(presetStops, true);

assert.equal(summary.legs.length, presetStops.length, "Round trip must include return leg");
assert.equal(summary.allLegsReliable, true);
assert.ok(summary.totalMappedDistanceKm > 200, "Coastal temple trail round trip > 200 km");
assert.ok(summary.hasGhatTerrain, "Kollur route should flag foothill/ghat terrain");

// Mixed mapped + custom unmapped stop
const mixedStops = [
  destinationToStop(destById.get("udupi"), "0"),
  createCustomStop("Relative Home Kundapura", "c1"),
  destinationToStop(destById.get("murudeshwar"), "1"),
];
const mixedSummary = calculateItinerarySummary(mixedStops, false);
assert.equal(mixedSummary.allLegsReliable, false);
assert.equal(mixedSummary.unmappedLegCount, 2);
assert.equal(mixedSummary.totalMappedDistanceKm, 0);

// WhatsApp & Google Maps URL builders
const waUrl = buildTripItineraryWhatsAppUrl({
  stops: presetStops,
  isRoundTrip: true,
  summary,
  fromDate: "10 Jan 2027",
  toDate: "12 Jan 2027",
  pickupTime: "06:00 AM",
  passengers: 5,
  luggageCount: 4,
  luggageSize: "medium",
  selectedVehicleName: "Premium SUV / MUV",
  isRecommendedMatch: true,
  travelStyle: "Early Morning Temple Darshan",
  preferences: ["Senior Citizen Comfort"],
  notes: "Prefer vegetarian lunch stop",
});
assert.ok(waUrl.startsWith("https://wa.me/919845511169?text="));
assert.ok(decodeURIComponent(waUrl).includes("Premium SUV / MUV (Smart Match)"));

const mapsUrl = buildGoogleMapsRouteUrl(presetStops, true);
assert.ok(mapsUrl.startsWith("https://www.google.com/maps/dir/"));

// 4. Test Google/YouTube-style place autocomplete search & Full-India geo boundaries
const sringeriMatches = searchIndianPlaces("sri");
assert.ok(
  sringeriMatches.some((p) => p.id === "sringeri"),
  "Searching 'sri' should suggest Sringeri"
);
const ootyMatches = searchIndianPlaces("oot");
assert.ok(ootyMatches[0]?.id === "ooty", "Searching 'oot' should rank Ooty first");

const defaultTrending = searchIndianPlaces("");
assert.ok(defaultTrending.length >= 5, "Empty search should provide trending suggestions");

const ootyStop = searchablePlaceToStop(ootyMatches[0], "t1");
assert.ok(typeof ootyStop.lat === "number" && typeof ootyStop.lng === "number");
assert.ok(SEARCHABLE_INDIA_PLACES.length >= 30);

// 5. Regression tests from pre-submission audit
const { formatDuration, buildMappedRouteKey, destinationToStop: toDestStop } = await import(
  "../lib/trip-planner.ts"
);
const { mapFleetIdToFormSelectValue } = await import("../lib/vehicle-recommender.ts");

// Bug #2: Tempo Traveller seating denominator must match selected variant (12 / 17 / 20)
const tempo12For4 = recommendVehicle({
  passengers: 4,
  luggageCount: 10,
  luggageSize: "large",
});
assert.strictEqual(tempo12For4.primary.vehicle.id, "tempo-traveller");
assert.strictEqual(tempo12For4.primary.variantLabel, "12-Seater Executive");
assert.strictEqual(tempo12For4.primary.variantMaxPassengers, 12);
assert.strictEqual(tempo12For4.primary.passengerUtilizationPct, 33);

const tempo17For14 = recommendVehicle({
  passengers: 14,
  luggageCount: 8,
  luggageSize: "medium",
});
assert.strictEqual(tempo17For14.primary.variantLabel, "17-Seater Executive");
assert.strictEqual(tempo17For14.primary.variantMaxPassengers, 17);
assert.strictEqual(tempo17For14.primary.passengerUtilizationPct, 82);

const tempo20For19 = recommendVehicle({
  passengers: 19,
  luggageCount: 10,
  luggageSize: "medium",
});
assert.strictEqual(tempo20For19.primary.variantLabel, "20-Seater Coach");
assert.strictEqual(tempo20For19.primary.variantMaxPassengers, 20);
assert.strictEqual(tempo20For19.primary.passengerUtilizationPct, 95);

// Bug #1: Sub-10 minute formatting & segment sum === total duration/distance invariant
assert.strictEqual(formatDuration(3), "3 min");
assert.strictEqual(formatDuration(8), "8 min");

const sampleIds = ["udupi", "kollur", "murudeshwar", "gokarna"];
const sampleStops = sampleIds.map((id, i) => {
  const dest = TRIP_DESTINATIONS.find((d) => d.id === id);
  assert.ok(dest, `Expected destination ${id}`);
  return toDestStop(dest, `audit-${i}`);
});

for (const roundTrip of [true, false]) {
  const auditSummary = calculateItinerarySummary(sampleStops, roundTrip);
  const legKmSum = auditSummary.legs.reduce((sum, l) => sum + (l.distanceKm ?? 0), 0);
  const legMinSum = auditSummary.legs.reduce((sum, l) => sum + (l.durationMinutes ?? 0), 0);
  assert.strictEqual(legKmSum, auditSummary.totalMappedDistanceKm);
  assert.strictEqual(legMinSum, auditSummary.totalMappedDurationMinutes);
  assert.strictEqual(formatDuration(legMinSum), auditSummary.totalDurationLabel);
}

const rtKey = buildMappedRouteKey(sampleStops, true);
const owKey = buildMappedRouteKey(sampleStops, false);
assert.ok(rtKey.startsWith("RT:") && owKey.startsWith("OW:"));
assert.notStrictEqual(rtKey, owKey);

// Bug #3: All Popular Pickup chips resolve cleanly (including Mangalore City)
for (const chipId of [
  "udupi",
  "manipal",
  "mangalore-ixe",
  "mangalore-city",
  "kundapura",
  "bengaluru",
  "goa",
]) {
  const found =
    TRIP_DESTINATIONS.find((d) => d.id === chipId) ||
    SEARCHABLE_INDIA_PLACES.find((p) => p.id === chipId);
  assert.ok(found, `Popular pickup chip '${chipId}' must resolve`);
}

// Bug #5: Form select value options stay aligned with ContactSection <select>
assert.strictEqual(
  mapFleetIdToFormSelectValue("sedan"),
  "Comfort Sedan (Dzire / Etios) — 1-4 Pax"
);
assert.strictEqual(
  mapFleetIdToFormSelectValue("suv"),
  "Premium SUV / MUV (Innova / Ertiga) — 6-7 Pax"
);
assert.strictEqual(
  mapFleetIdToFormSelectValue("tempo-traveller"),
  "Tempo Traveller — 12-20 Pax"
);

console.log("All vehicle-recommender, search autocomplete & trip-planner self-checks passed!");
