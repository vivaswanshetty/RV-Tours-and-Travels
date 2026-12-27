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
import {
  INDIA_OUTLINE_GEO,
  KARNATAKA_OUTLINE_GEO,
} from "../lib/india-geo.ts";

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
assert.ok(INDIA_OUTLINE_GEO.length >= 30 && KARNATAKA_OUTLINE_GEO.length >= 10);

console.log("All vehicle-recommender, search autocomplete & India map self-checks passed!");
