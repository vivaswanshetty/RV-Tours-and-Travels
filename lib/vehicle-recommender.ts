export type LuggageSizeId = "small" | "medium" | "large";
export type FleetVehicleId = "sedan" | "suv" | "tempo-traveller";

export interface LuggageSizeSpec {
  id: LuggageSizeId;
  label: string;
  shortLabel: string;
  examples: string;
  units: number;
}

export const LUGGAGE_SIZE_SPECS: Record<LuggageSizeId, LuggageSizeSpec> = {
  small: {
    id: "small",
    label: "Small / Carry-on",
    shortLabel: "Carry-on",
    examples: "Backpacks, totes, small duffel bags",
    units: 1.0,
  },
  medium: {
    id: "medium",
    label: "Medium Suitcases",
    shortLabel: "Medium",
    examples: '22–24" cabin trolleys & travel bags',
    units: 1.5,
  },
  large: {
    id: "large",
    label: "Large Suitcases",
    shortLabel: "Large",
    examples: '26–30" check-in suitcases & trunks',
    units: 2.2,
  },
};

export interface FleetCapacityConfigItem {
  id: FleetVehicleId;
  name: string;
  tagline: string;
  imageSrc: string;
  imageAlt: string;
  maxPassengers: number;
  comfortablePassengers: number;
  /** Standard luggage units in closed boot without compromising seating */
  maxLuggageUnits: number;
  /** Boot capacity when all rows (including 3rd row on MUV) are occupied */
  maxBootLuggageFullSeating?: number;
  /** Extended capacity when an outstation roof carrier is equipped */
  maxRoofCarrierUnits?: number;
  comfortLuggageUnits: number;
  highlights: string[];
  formSelectValue: string;
  variants?: { maxPax: number; label: string }[];
}

/**
 * Realistic, single-source configurable capacities for RV Tours & Travels fleet.
 * Update numbers here if vehicle allocations change.
 */
export const FLEET_CAPACITY_CONFIG: Record<FleetVehicleId, FleetCapacityConfigItem> = {
  sedan: {
    id: "sedan",
    name: "Comfort Sedan",
    tagline: "Toyota Etios / Maruti Dzire or equivalent",
    imageSrc: "/fleet-etios-v2.jpg",
    imageAlt: "Toyota Etios / Maruti Dzire AC Sedan - RV Tours & Travels Fleet",
    maxPassengers: 4,
    comfortablePassengers: 3,
    maxLuggageUnits: 4.5,
    comfortLuggageUnits: 3.2,
    highlights: [
      "Most economical choice for 1–4 travelers",
      "Smooth city traffic & temple street access",
      "Chilled AC with clean sedan boot",
    ],
    formSelectValue: "Comfort Sedan (Dzire / Etios) — 1-4 Pax",
  },
  suv: {
    id: "suv",
    name: "Premium SUV / MUV",
    tagline: "Toyota Innova Crysta / Ertiga or equivalent",
    imageSrc: "/fleet-innova-v2.jpg",
    imageAlt: "Toyota Innova Crysta / Ertiga AC SUV - RV Tours & Travels Fleet",
    maxPassengers: 7,
    comfortablePassengers: 6,
    maxLuggageUnits: 9.5,
    maxBootLuggageFullSeating: 5.0,
    maxRoofCarrierUnits: 9.5,
    comfortLuggageUnits: 6.8,
    highlights: [
      "Captain-seat legroom & superior ghat suspension",
      "Foldable 3rd row unlocks wide cargo space",
      "Optional roof carrier for 6–7 pax outstation luggage",
    ],
    formSelectValue: "Premium SUV / MUV (Innova / Ertiga) — 6-7 Pax",
  },
  "tempo-traveller": {
    id: "tempo-traveller",
    name: "Tempo Traveller",
    tagline: "12 / 17 / 20 Seater Force Executive",
    imageSrc: "/fleet-tempo-v2.jpg",
    imageAlt: "Force Tempo Traveller AC Minibus - RV Tours & Travels Fleet",
    maxPassengers: 20,
    comfortablePassengers: 17,
    maxLuggageUnits: 30.0,
    comfortLuggageUnits: 24.0,
    variants: [
      { maxPax: 12, label: "12-Seater Executive" },
      { maxPax: 17, label: "17-Seater Executive" },
      { maxPax: 20, label: "20-Seater Coach" },
    ],
    highlights: [
      "High-roof pushback seats & walk-through aisle",
      "Dedicated rear hold for 10+ large suitcases",
      "Individual AC vents across every seating row",
    ],
    formSelectValue: "Tempo Traveller — 12-20 Pax",
  },
};

export interface VehicleRecommendationInput {
  passengers: number;
  luggageCount: number;
  luggageSize: LuggageSizeId;
  hasGhatTerrain?: boolean;
}

export type FitStatus = "ideal" | "tight" | "exceeds";

export interface VehicleEvaluation {
  vehicle: FleetCapacityConfigItem;
  variantLabel: string;
  variantMaxPassengers: number;
  fits: boolean;
  fitStatus: FitStatus;
  requiresRoofCarrier: boolean;
  passengerUtilizationPct: number;
  luggageUtilizationPct: number;
  reason: string;
  tradeoffNote?: string;
}

export interface VehicleRecommendationResult {
  input: {
    passengers: number;
    luggageCount: number;
    luggageSize: LuggageSizeId;
    luggageUnits: number;
  };
  primary: VehicleEvaluation;
  alternatives: VehicleEvaluation[];
  allEvaluations: VehicleEvaluation[];
  isExceptionalCase: boolean;
  exceptionalTitle?: string;
  exceptionalDetail?: string;
  convoySuggestion?: string;
  luggageSummaryLabel: string;
}

function getTempoVariant(passengers: number): { maxPax: number; label: string } {
  const variants = FLEET_CAPACITY_CONFIG["tempo-traveller"].variants ?? [];
  for (const v of variants) {
    if (passengers <= v.maxPax) return v;
  }
  const fallbackMax = FLEET_CAPACITY_CONFIG["tempo-traveller"].maxPassengers;
  return variants[variants.length - 1] ?? { maxPax: fallbackMax, label: `${fallbackMax}-Seater Coach` };
}

function buildConvoySuggestion(passengers: number, luggageUnits: number): string {
  const tempoCount = Math.max(2, Math.ceil(passengers / 20));
  const extraForLuggage = luggageUnits > tempoCount * 28 ? 1 : 0;

  if (passengers <= 24 && luggageUnits <= 34) {
    const remaining = passengers - 20;
    if (remaining <= 4 && luggageUnits <= 30) {
      return "1 × 20-Seater Tempo Traveller + 1 × Comfort Sedan";
    }
  }
  if (passengers <= 27 && luggageUnits <= 36) {
    return "1 × 20-Seater Tempo Traveller + 1 × Innova Crysta SUV";
  }
  return `${tempoCount + extraForLuggage} × Executive Tempo Travellers (Custom Fleet Convoy)`;
}

function evaluateVehicle(
  id: FleetVehicleId,
  passengers: number,
  luggageCount: number,
  luggageUnits: number,
  luggageSize: LuggageSizeId,
  hasGhatTerrain: boolean
): VehicleEvaluation {
  const cfg = FLEET_CAPACITY_CONFIG[id];
  const sizeSpec = LUGGAGE_SIZE_SPECS[luggageSize];
  const bagPhrase =
    luggageCount === 0
      ? "no check-in luggage"
      : `${luggageCount} ${sizeSpec.shortLabel.toLowerCase()} ${luggageCount === 1 ? "bag" : "bags"}`;

  if (id === "sedan") {
    const paxFits = passengers <= cfg.maxPassengers;
    const lugFits = luggageUnits <= cfg.maxLuggageUnits;
    const fits = paxFits && lugFits;
    const isTight = fits && ((passengers === 4 && luggageUnits > 3.0) || luggageUnits > cfg.comfortLuggageUnits);
    const paxPct = Math.min(100, Math.round((passengers / cfg.maxPassengers) * 100));
    const lugPct = Math.min(100, Math.round((luggageUnits / cfg.maxLuggageUnits) * 100));

    let reason = `Smooth, fuel-efficient fit for ${passengers} ${passengers === 1 ? "traveler" : "travelers"} with ${bagPhrase} in the sedan trunk.`;
    let tradeoffNote: string | undefined;

    if (!paxFits) {
      reason = `Seats up to ${cfg.maxPassengers} passengers — cannot safely accommodate ${passengers} travelers.`;
    } else if (!lugFits) {
      reason = `Passenger cabin fits ${passengers}, but ${bagPhrase} exceeds a sedan trunk's safe capacity.`;
    } else if (isTight) {
      reason = `Fits ${passengers} travelers and ${bagPhrase}, though boot space will be near full capacity (Toyota Etios advised over Dzire).`;
      tradeoffNote = "Cozy fit — consider upgrading to Innova Crysta for extra cabin and boot breathing room.";
    } else if (hasGhatTerrain) {
      tradeoffNote = "Works well on ghat roads; an SUV offers wider cabin comfort for multi-hour hill climbs.";
    }

    return {
      vehicle: cfg,
      variantLabel: cfg.tagline,
      variantMaxPassengers: cfg.maxPassengers,
      fits,
      fitStatus: !fits ? "exceeds" : isTight ? "tight" : "ideal",
      requiresRoofCarrier: false,
      passengerUtilizationPct: paxPct,
      luggageUtilizationPct: lugPct,
      reason,
      tradeoffNote,
    };
  }

  if (id === "suv") {
    const paxFits = passengers <= cfg.maxPassengers;
    const fullSeating = passengers >= 6;
    const standardBootLimit = fullSeating
      ? cfg.maxBootLuggageFullSeating ?? 5.0
      : cfg.maxLuggageUnits;
    const maxLimitWithCarrier = fullSeating
      ? cfg.maxRoofCarrierUnits ?? 9.5
      : cfg.maxLuggageUnits;

    const requiresRoofCarrier = paxFits && fullSeating && luggageUnits > standardBootLimit && luggageUnits <= maxLimitWithCarrier;
    const lugFits = luggageUnits <= maxLimitWithCarrier;
    const fits = paxFits && lugFits;
    const isTight = fits && (requiresRoofCarrier || (passengers === 7 && luggageUnits > 4.2));

    const paxPct = Math.min(100, Math.round((passengers / cfg.maxPassengers) * 100));
    const effectiveMaxLug = fullSeating ? maxLimitWithCarrier : cfg.maxLuggageUnits;
    const lugPct = Math.min(100, Math.round((luggageUnits / effectiveMaxLug) * 100));

    let reason = "";
    let tradeoffNote: string | undefined;

    if (!paxFits) {
      reason = `Maximum legal capacity is ${cfg.maxPassengers} passengers — ${passengers} travelers require a Tempo Traveller.`;
    } else if (!lugFits) {
      reason = `Even with 3rd-row flexibility, ${bagPhrase} for ${passengers} guests exceeds SUV cargo limits.`;
    } else if (requiresRoofCarrier) {
      reason = `Seats all ${passengers} travelers comfortably; ${bagPhrase} fits cleanly by equipping an outstation roof luggage carrier.`;
      tradeoffNote = "Includes roof carrier setup; choose Tempo Traveller if you prefer all luggage stored indoors.";
    } else if (passengers <= 4 && luggageUnits > FLEET_CAPACITY_CONFIG.sedan.maxLuggageUnits) {
      reason = `While ${passengers} ${passengers === 1 ? "guest fits" : "guests fit"} in a Sedan, ${bagPhrase} overflows a sedan boot. Folding the SUV's 3rd row handles it effortlessly.`;
    } else if (hasGhatTerrain) {
      reason = `Ideal blend of captain-seat comfort, ghat stability, and flexible luggage space for ${passengers} travelers with ${bagPhrase}.`;
    } else {
      reason = `Spacious ${passengers <= 5 ? "2-row + folded cargo" : "3-row"} cabin with generous legroom for ${passengers} travelers and ${bagPhrase}.`;
    }

    return {
      vehicle: cfg,
      variantLabel: cfg.tagline,
      variantMaxPassengers: cfg.maxPassengers,
      fits,
      fitStatus: !fits ? "exceeds" : isTight ? "tight" : "ideal",
      requiresRoofCarrier,
      passengerUtilizationPct: paxPct,
      luggageUtilizationPct: lugPct,
      reason,
      tradeoffNote,
    };
  }

    const paxFits = passengers <= cfg.maxPassengers;
    const lugFits = luggageUnits <= cfg.maxLuggageUnits;
    const fits = paxFits && lugFits;
    const tempoVariant = getTempoVariant(passengers);
    const variantLabel = tempoVariant.label;
    const variantMaxPassengers = tempoVariant.maxPax;
    const paxPct = Math.min(100, Math.round((passengers / variantMaxPassengers) * 100));
  const lugPct = Math.min(100, Math.round((luggageUnits / cfg.maxLuggageUnits) * 100));
  const isTight = fits && (passengers >= 19 || luggageUnits > cfg.comfortLuggageUnits);

  let reason = "";
  let tradeoffNote: string | undefined;

  if (!paxFits) {
    reason = `Single executive coach holds up to ${cfg.maxPassengers} passengers — ${passengers} travelers require a coordinated multi-vehicle convoy.`;
  } else if (!lugFits) {
    reason = `Luggage volume (${bagPhrase}) exceeds a single Tempo Traveller hold — a support luggage vehicle is advised.`;
  } else if (passengers <= 7) {
    reason = `Keeps all ${passengers} travelers and heavy ${bagPhrase} safely inside one air-conditioned cabin without relying on roof racks.`;
    tradeoffNote = "Larger coach than needed for seating alone — recommended when luggage volume is heavy.";
  } else {
    reason = `${variantLabel} gives ${passengers} group members individual pushback seating, aisle comfort, and dedicated rear storage for ${bagPhrase}.`;
  }

  return {
    vehicle: cfg,
    variantLabel,
    variantMaxPassengers,
    fits,
    fitStatus: !fits ? "exceeds" : isTight ? "tight" : "ideal",
    requiresRoofCarrier: false,
    passengerUtilizationPct: paxPct,
    luggageUtilizationPct: lugPct,
    reason,
    tradeoffNote,
  };
}

/**
 * Deterministic recommendation engine matching passenger count, luggage quantity,
 * and luggage size to the best RV Tours & Travels vehicle, plus alternatives.
 */
export function recommendVehicle(rawInput: VehicleRecommendationInput): VehicleRecommendationResult {
  const passengers = Math.max(1, Math.min(60, Math.round(rawInput.passengers || 1)));
  const luggageCount = Math.max(0, Math.min(60, Math.round(rawInput.luggageCount || 0)));
  const luggageSize: LuggageSizeId = LUGGAGE_SIZE_SPECS[rawInput.luggageSize]
    ? rawInput.luggageSize
    : "medium";
  const hasGhatTerrain = Boolean(rawInput.hasGhatTerrain);

  const sizeSpec = LUGGAGE_SIZE_SPECS[luggageSize];
  const luggageUnits = Number((luggageCount * sizeSpec.units).toFixed(1));
  const luggageSummaryLabel =
    luggageCount === 0
      ? "No Check-in Bags (Handbags only)"
      : `${luggageCount} × ${sizeSpec.label}`;

  const sedanEval = evaluateVehicle("sedan", passengers, luggageCount, luggageUnits, luggageSize, hasGhatTerrain);
  const suvEval = evaluateVehicle("suv", passengers, luggageCount, luggageUnits, luggageSize, hasGhatTerrain);
  const tempoEval = evaluateVehicle("tempo-traveller", passengers, luggageCount, luggageUnits, luggageSize, hasGhatTerrain);

  const allEvaluations = [sedanEval, suvEval, tempoEval];

  // Exceptional case: exceeds even single 20-seater Tempo Traveller capacity
  if (!sedanEval.fits && !suvEval.fits && !tempoEval.fits) {
    const convoySuggestion = buildConvoySuggestion(passengers, luggageUnits);
    const primary: VehicleEvaluation = {
      ...tempoEval,
      variantLabel: convoySuggestion,
      fitStatus: "exceeds",
      reason: `For ${passengers} passengers and ${luggageSummaryLabel.toLowerCase()}, R Ramesh arranges a coordinated ${convoySuggestion} so everyone travels together comfortably.`,
    };

    return {
      input: { passengers, luggageCount, luggageSize, luggageUnits },
      primary,
      alternatives: [suvEval],
      allEvaluations,
      isExceptionalCase: true,
      exceptionalTitle: "Custom Multi-Vehicle Fleet Arrangement Recommended",
      exceptionalDetail: `Single-vehicle limits are 20 passengers or ~30 bag units. We coordinate paired vehicles (${convoySuggestion}) with synchronized departures directly with R Ramesh.`,
      convoySuggestion,
      luggageSummaryLabel,
    };
  }

  // Choose primary recommendation among vehicles that fit
  let primary: VehicleEvaluation;
  const alternatives: VehicleEvaluation[] = [];

  if (sedanEval.fits) {
    // Prefer SUV as primary when 4 passengers + tight trunk AND ghat hills, or keep Sedan if ideal
    if (sedanEval.fitStatus === "tight" && hasGhatTerrain && suvEval.fits) {
      primary = suvEval;
      alternatives.push({
        ...sedanEval,
        tradeoffNote: "Budget alternative — fits tightly on short coastal trips if packing light.",
      });
    } else {
      primary = sedanEval;
      if (suvEval.fits) {
        alternatives.push({
          ...suvEval,
          tradeoffNote:
            sedanEval.fitStatus === "tight"
              ? "Recommended comfort upgrade for generous legroom and stress-free boot loading."
              : "Spacious upgrade with captain seats — great for seniors or Western Ghats hills.",
        });
      }
    }
  } else if (suvEval.fits) {
    // If 6-7 passengers need a roof carrier AND luggage exceeds 7.0 units, prefer Tempo indoors
    if (suvEval.requiresRoofCarrier && luggageUnits > 7.0 && tempoEval.fits) {
      primary = tempoEval;
      alternatives.push({
        ...suvEval,
        tradeoffNote: "Value alternative — seats 6–7 guests with an outstation roof luggage carrier.",
      });
    } else {
      primary = suvEval;
      if (tempoEval.fits) {
        alternatives.push({
          ...tempoEval,
          tradeoffNote: suvEval.requiresRoofCarrier
            ? "Upgrade to keep all luggage inside the cabin without using a roof rack."
            : "Group upgrade if extra guests or large ceremonial luggage join later.",
        });
      }
    }
  } else {
    primary = tempoEval;
    // Include SUV as note if passenger count alone would fit SUV (luggage overflow scenario)
    if (passengers <= FLEET_CAPACITY_CONFIG.suv.maxPassengers) {
      alternatives.push({
        ...suvEval,
        tradeoffNote: "Seats your party, but luggage exceeds SUV capacity — splitting bags or reducing suitcase count would be needed.",
      });
    }
  }

  return {
    input: { passengers, luggageCount, luggageSize, luggageUnits },
    primary,
    alternatives,
    allEvaluations,
    isExceptionalCase: suvEval.requiresRoofCarrier && primary.vehicle.id === "suv",
    exceptionalTitle:
      suvEval.requiresRoofCarrier && primary.vehicle.id === "suv"
        ? "Roof Carrier Note for Full-Capacity Seating"
        : undefined,
    exceptionalDetail:
      suvEval.requiresRoofCarrier && primary.vehicle.id === "suv"
        ? "With 6–7 passengers seated, the SUV's 3rd row stays upright. We equip a weatherproof roof luggage carrier at no hassle — just mention it when sending your enquiry."
        : undefined,
    luggageSummaryLabel,
  };
}

export function mapMembersToFormSelectValue(passengers: number): string {
  if (passengers <= 2) return "1 - 2 Members (Couples / Solo)";
  if (passengers <= 4) return "3 - 4 Members (Small Family / Sedan)";
  if (passengers <= 7) return "5 - 7 Members (Family / Innova Crysta)";
  if (passengers <= 12) return "8 - 12 Members (Group / Executive Tempo)";
  return "13 - 20 Members (Large Group / Tempo)";
}

export function mapMembersToModalSelectValue(passengers: number): string {
  if (passengers <= 2) return "1 - 2 Members";
  if (passengers <= 4) return "3 - 4 Members";
  if (passengers <= 7) return "5 - 7 Members";
  if (passengers <= 12) return "8 - 12 Members";
  return "13+ Members";
}

export function mapFleetIdToFormSelectValue(id: FleetVehicleId): string {
  return FLEET_CAPACITY_CONFIG[id].formSelectValue;
}

export function mapFleetIdToModalSelectValue(id: FleetVehicleId): string {
  if (id === "sedan") return "Comfort Sedan (Dzire / Etios) — 1-4 Pax";
  if (id === "suv") return "Premium SUV / MUV (Innova Crysta / Ertiga) — 6-7 Pax";
  return "Tempo Traveller (Force Executive) — 12-20 Pax";
}
