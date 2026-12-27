"use client";

import React, { useState, useMemo, useRef, useEffect } from "react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { Reorder, useReducedMotion } from "motion/react";
import {
  MapPin,
  Plus,
  Check,
  ArrowUp,
  ArrowDown,
  Trash2,
  GripVertical,
  RotateCcw,
  Calendar,
  SlidersHorizontal,
  Route,
  Search,
  ArrowRight,
  CheckCircle2,
  Navigation,
  Car,
  X,
} from "lucide-react";
import {
  TRIP_DESTINATIONS,
  PRESET_ITINERARIES,
  TRAVEL_STYLES,
  PREFERENCE_TAGS,
  calculateItinerarySummary,
  destinationToStop,
  createCustomStop,
  searchablePlaceToStop,
  searchIndianPlaces,
  buildTripItineraryWhatsAppUrl,
  formatDateRangeLabel,
  saveTripBookingDraft,
  type DestinationCategory,
  type ItineraryStop,
  type TripDestination,
  type SearchableIndiaPlace,
} from "@/lib/trip-planner";
import {
  recommendVehicle,
  mapFleetIdToFormSelectValue,
  mapMembersToFormSelectValue,
  mapMembersToModalSelectValue,
  type FleetVehicleId,
  type LuggageSizeId,
} from "@/lib/vehicle-recommender";
import ModernDatePicker, { ModernTimePicker, parseDateString } from "./ModernDatePicker";
import VehicleRecommender from "./VehicleRecommender";
import TripMapCanvas from "./TripMapCanvas";
import WhatsAppIcon from "./WhatsAppIcon";

const CATEGORY_TABS: { id: "all" | DestinationCategory; label: string }[] = [
  { id: "all", label: "All Stops" },
  { id: "temples", label: "Sacred Temples" },
  { id: "coastal", label: "Coastal & Beaches" },
  { id: "ghats", label: "Western Ghats" },
  { id: "heritage", label: "Heritage & Cities" },
  { id: "transit", label: "Airports" },
];

function inferTripDaysSelectValue(
  fromDate: string,
  toDate: string,
  totalKm: number,
  isRoundTrip: boolean
): string {
  const from = parseDateString(fromDate);
  const to = parseDateString(toDate);
  let days = 1;

  if (from && to && to >= from) {
    const diffDays = Math.round((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    days = Math.max(1, diffDays);
  } else if (totalKm > 550 || (isRoundTrip && totalKm > 420)) {
    days = 3;
  } else if (totalKm > 240) {
    days = 2;
  }

  if (days <= 1) return "1 Day (Same Day Return / Airport)";
  if (days === 2) return "2 Days / 1 Night (Weekend / Coastal)";
  if (days === 3) return "3 Days / 2 Nights (Temple / Hill Station)";
  if (days === 4) return "4 Days / 3 Nights (Heritage Circuit)";
  return "5+ Days (Custom Multi-Day Outstation)";
}

function HighlightedMatch({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, idx)}
      <span className="bg-[#E0C068]/35 text-[#14120F] font-bold rounded px-0.5">
        {text.slice(idx, idx + q.length)}
      </span>
      {text.slice(idx + q.length)}
    </>
  );
}

export default function TripPlannerStudio() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const shouldReduceMotion = useReducedMotion();

  const destMap = useMemo(
    () => new Map(TRIP_DESTINATIONS.map((d) => [d.id, d])),
    []
  );

  // Default initial route: Coastal Temple Trail (Udupi -> Kollur -> Murudeshwar)
  const [stops, setStops] = useState<ItineraryStop[]>(() => {
    const initialIds = ["udupi", "kollur", "murudeshwar"];
    return initialIds
      .map((id, i) => {
        const dest = TRIP_DESTINATIONS.find((d) => d.id === id);
        return dest ? destinationToStop(dest, `init-${i}`) : null;
      })
      .filter((s): s is ItineraryStop => s !== null);
  });

  const [isRoundTrip, setIsRoundTrip] = useState(true);
  const [activeCategory, setActiveCategory] = useState<"all" | DestinationCategory>("all");

  // Search bar state (YouTube/Google-style autocomplete)
  const [placeQuery, setPlaceQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(-1);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [pickupTime, setPickupTime] = useState("");
  const [travelStyle, setTravelStyle] = useState<string>(TRAVEL_STYLES[0]);
  const [selectedPrefs, setSelectedPrefs] = useState<string[]>(["Full AC Throughout"]);
  const [notes, setNotes] = useState("");

  // Smart Ride state (integrated with VehicleRecommender, hydrated from query params if present)
  const [passengers, setPassengers] = useState(() => {
    const raw = searchParams.get("pax");
    const n = raw ? Number(raw) : NaN;
    return !Number.isNaN(n) && n >= 1 ? Math.min(60, Math.round(n)) : 4;
  });
  const [luggageCount, setLuggageCount] = useState(() => {
    const raw = searchParams.get("bags");
    const n = raw ? Number(raw) : NaN;
    return !Number.isNaN(n) && n >= 0 ? Math.min(60, Math.round(n)) : 2;
  });
  const [luggageSize, setLuggageSize] = useState<LuggageSizeId>(() => {
    const s = searchParams.get("size");
    return s === "small" || s === "medium" || s === "large" ? s : "medium";
  });
  const [chosenVehicleId, setChosenVehicleId] = useState<FleetVehicleId | null>(null);

  // Optional traveler info for quick WhatsApp / Enquiry History logging
  const [passengerName, setPassengerName] = useState("");
  const [passengerPhone, setPassengerPhone] = useState("");
  const [sentConfirmation, setSentConfirmation] = useState<string | null>(null);
  const nextUidRef = useRef(1);

  // Close autocomplete dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setSearchFocused(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const searchSuggestions = useMemo(
    () => searchIndianPlaces(placeQuery, 7),
    [placeQuery]
  );

  const summary = useMemo(
    () => calculateItinerarySummary(stops, isRoundTrip),
    [stops, isRoundTrip]
  );

  const rideResult = useMemo(
    () =>
      recommendVehicle({
        passengers,
        luggageCount,
        luggageSize,
        hasGhatTerrain: summary.hasGhatTerrain,
      }),
    [passengers, luggageCount, luggageSize, summary.hasGhatTerrain]
  );

  const activeVehicleEval =
    rideResult.allEvaluations.find((e) => e.vehicle.id === chosenVehicleId) ??
    rideResult.primary;

  const isRecommendedMatch =
    activeVehicleEval.vehicle.id === rideResult.primary.vehicle.id;

  const selectedVehicleDisplayName =
    rideResult.isExceptionalCase &&
    rideResult.convoySuggestion &&
    isRecommendedMatch
      ? rideResult.convoySuggestion
      : `${activeVehicleEval.vehicle.name} (${activeVehicleEval.variantLabel})`;

  const nextUid = () => String(nextUidRef.current++);

  const handleApplyPreset = (presetId: string) => {
    const preset = PRESET_ITINERARIES.find((p) => p.id === presetId);
    if (!preset) return;
    const nextStops = preset.stopIds
      .map((id, idx) => {
        const dest = destMap.get(id);
        return dest ? destinationToStop(dest, `${nextUid()}-${idx}`) : null;
      })
      .filter((s): s is ItineraryStop => s !== null);
    setStops(nextStops);
    setIsRoundTrip(preset.isRoundTrip);
  };

  const handleAddDestination = (dest: TripDestination) => {
    const existing = stops.find((s) => s.destinationId === dest.id);
    if (existing) {
      if (stops.length > 1) {
        setStops((prev) => prev.filter((s) => s.uid !== existing.uid));
      }
      return;
    }
    setStops((prev) => [...prev, destinationToStop(dest, nextUid())]);
  };

  const handleAddPlaceStop = (newStop: ItineraryStop) => {
    const existing = newStop.destinationId
      ? stops.find((s) => s.destinationId === newStop.destinationId)
      : null;
    if (existing) {
      if (stops.length > 1) {
        setStops((prev) => prev.filter((s) => s.uid !== existing.uid));
      }
      return;
    }
    setStops((prev) => [...prev, newStop]);
  };

  const handleSelectSuggestion = (place: SearchableIndiaPlace) => {
    const existing = stops.find((s) => s.destinationId === place.id);
    if (!existing) {
      setStops((prev) => [...prev, searchablePlaceToStop(place, nextUid())]);
    }
    setPlaceQuery("");
    setSearchFocused(false);
    setHighlightedIdx(-1);
  };

  const handleSubmitCustomSearch = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (
      highlightedIdx >= 0 &&
      highlightedIdx < searchSuggestions.length
    ) {
      handleSelectSuggestion(searchSuggestions[highlightedIdx]);
      return;
    }
    const trimmed = placeQuery.trim();
    if (!trimmed) return;

    // If top suggestion matches exact shortName/name, prefer mapped place
    const exactMatch = searchSuggestions.find(
      (p) =>
        p.shortName.toLowerCase() === trimmed.toLowerCase() ||
        p.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (exactMatch) {
      handleSelectSuggestion(exactMatch);
      return;
    }

    setStops((prev) => [...prev, createCustomStop(trimmed, nextUid())]);
    setPlaceQuery("");
    setSearchFocused(false);
    setHighlightedIdx(-1);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const totalOptions =
      searchSuggestions.length + (placeQuery.trim().length > 0 ? 1 : 0);

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSearchFocused(true);
      setHighlightedIdx((prev) => (prev + 1) % Math.max(1, totalOptions));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIdx((prev) =>
        prev <= 0 ? Math.max(0, totalOptions - 1) : prev - 1
      );
    } else if (e.key === "Escape") {
      setSearchFocused(false);
      setHighlightedIdx(-1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (highlightedIdx === searchSuggestions.length && placeQuery.trim()) {
        setStops((prev) => [...prev, createCustomStop(placeQuery.trim(), nextUid())]);
        setPlaceQuery("");
        setSearchFocused(false);
        setHighlightedIdx(-1);
      } else {
        handleSubmitCustomSearch();
      }
    }
  };

  const handleMoveStop = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= stops.length) return;
    setStops((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const handleRemoveStop = (uid: string) => {
    if (stops.length <= 1) return;
    setStops((prev) => prev.filter((s) => s.uid !== uid));
  };

  const togglePreference = (pref: string) => {
    setSelectedPrefs((prev) =>
      prev.includes(pref) ? prev.filter((p) => p !== pref) : [...prev, pref]
    );
  };

  const filteredDestinations = useMemo(() => {
    if (activeCategory === "all") return TRIP_DESTINATIONS;
    return TRIP_DESTINATIONS.filter((d) => d.category === activeCategory);
  }, [activeCategory]);

  const selectedDestinationIds = useMemo(
    () => new Set(stops.map((s) => s.destinationId).filter(Boolean)),
    [stops]
  );

  const buildItineraryNotesBlock = () => {
    const routeStr = stops.map((s, i) => `${i + 1}. ${s.shortName}`).join(" -> ");
    const fullRoute =
      isRoundTrip && stops.length > 1
        ? `${routeStr} -> Return to ${stops[0].shortName}`
        : routeStr;
    const distPart =
      summary.mappedLegCount > 0
        ? `Est. ${summary.totalMappedDistanceKm} km (${summary.totalDurationLabel})`
        : "Distance to be confirmed";
    const prefPart = selectedPrefs.length > 0 ? selectedPrefs.join(", ") : "Standard";
    const parts = [
      `Custom Itinerary (${isRoundTrip ? "Round Trip" : "One-Way"}): ${fullRoute}`,
      `Distance/Time: ${distPart}`,
      `Luggage: ${rideResult.luggageSummaryLabel}`,
      `Pace: ${travelStyle} | Preferences: ${prefPart}`,
    ];
    if (notes.trim()) parts.push(`Notes: ${notes.trim()}`);
    return parts.join(" | ");
  };

  const handleSendWhatsApp = () => {
    const whatsappUrl = buildTripItineraryWhatsAppUrl({
      passengerName,
      passengerPhone,
      stops,
      isRoundTrip,
      summary,
      fromDate,
      toDate,
      pickupTime,
      passengers,
      luggageCount,
      luggageSize,
      selectedVehicleName: selectedVehicleDisplayName,
      isRecommendedMatch,
      travelStyle,
      preferences: selectedPrefs,
      notes,
    });

    const refCode = `RV-${Date.now().toString().slice(-6)}`;
    const pickupLoc = stops[0]?.shortName || "Udupi";
    const destStops =
      stops.length > 1
        ? stops
            .slice(1)
            .map((s) => s.shortName)
            .join(" ➔ ")
        : stops[0]?.shortName || "Custom Route";

    try {
      const now = new Date();
      const createdAt =
        now.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) +
        ", " +
        now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });

      const existingRaw = localStorage.getItem("rv_trip_enquiry_history");
      const existing = existingRaw ? JSON.parse(existingRaw) : [];
      const newRecord = {
        id: refCode,
        refCode,
        name: passengerName.trim() || "Custom Trip Planner Guest",
        phone: passengerPhone.trim() || "Via WhatsApp",
        serviceType: "Custom Tour Package",
        vehicleType: selectedVehicleDisplayName,
        members: mapMembersToFormSelectValue(passengers),
        tripDays: inferTripDaysSelectValue(
          fromDate,
          toDate,
          summary.totalMappedDistanceKm,
          isRoundTrip
        ),
        pickupLocation: pickupLoc,
        destination: destStops,
        fromDate,
        toDate,
        travelDates: formatDateRangeLabel(fromDate, toDate),
        pickupTime,
        message: buildItineraryNotesBlock(),
        createdAt,
      };
      localStorage.setItem(
        "rv_trip_enquiry_history",
        JSON.stringify([newRecord, ...existing].slice(0, 10))
      );
    } catch {
      // Ignore private storage errors
    }

    try {
      fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: passengerName.trim() || "Custom Trip Planner Guest",
          phone: passengerPhone.trim() || "WhatsApp Direct",
          serviceType: "Custom Tour Package",
          vehicleType: selectedVehicleDisplayName,
          members: mapMembersToFormSelectValue(passengers),
          tripDays: inferTripDaysSelectValue(
            fromDate,
            toDate,
            summary.totalMappedDistanceKm,
            isRoundTrip
          ),
          pickupLocation: pickupLoc,
          destination: destStops,
          travelDates: formatDateRangeLabel(fromDate, toDate),
          pickupTime,
          message: buildItineraryNotesBlock(),
          refCode,
        }),
      }).catch(() => {});
    } catch {
      // Ignore
    }

    const win = window.open(whatsappUrl, "_blank", "noopener,noreferrer");
    if (!win) window.location.href = whatsappUrl;
    setSentConfirmation(refCode);
  };

  const handleCarryToEnquiryForm = () => {
    const pickupLoc = stops[0]?.shortName || "Udupi";
    const destStops =
      stops.length > 1
        ? stops
            .slice(1)
            .map((s) => s.shortName)
            .join(" → ")
        : stops[0]?.shortName || "Custom Karnataka Route";

    const vehicleValue =
      rideResult.isExceptionalCase &&
      rideResult.convoySuggestion &&
      isRecommendedMatch
        ? "Advise me based on group"
        : mapFleetIdToFormSelectValue(activeVehicleEval.vehicle.id);

    saveTripBookingDraft({
      source: "trip-planner",
      serviceType: "Custom Tour Package",
      vehicleType: vehicleValue,
      vehicleId: activeVehicleEval.vehicle.id,
      members: mapMembersToFormSelectValue(passengers),
      membersModal: mapMembersToModalSelectValue(passengers),
      passengerCount: passengers,
      tripDays: inferTripDaysSelectValue(
        fromDate,
        toDate,
        summary.totalMappedDistanceKm,
        isRoundTrip
      ),
      pickupLocation: pickupLoc,
      destination: destStops,
      fromDate,
      toDate,
      pickupTime,
      message: buildItineraryNotesBlock(),
      createdAtMs: Date.now(),
    });

    router.push("/contact?prefill=1#contact-enquiry-form");
  };

  return (
    <div className="bg-[#F6F3EC] text-[#14120F]">
      {/* SECTION A: Quick Templates + Steps 1-3 + Sticky Interactive India Map */}
      <section className="py-12 sm:py-16 border-b border-[#DCD4C4]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          {/* Quick-Start Route Presets */}
          <div className="bg-[#EFEAE0] border border-[#DCD4C4] rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-[#1F4C4C]">
                <Route className="w-3.5 h-3.5 text-[#B08D3F]" />
                <span>QUICK-START ROUTE TEMPLATES (OR CUSTOMIZE BELOW)</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  const udupi = destMap.get("udupi");
                  if (udupi) setStops([destinationToStop(udupi, nextUid())]);
                  setSentConfirmation(null);
                }}
                className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-[#B08D3F] hover:text-[#14120F] uppercase cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset to Udupi Start</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {PRESET_ITINERARIES.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleApplyPreset(preset.id)}
                  className="p-3 bg-[#F6F3EC] hover:bg-[#14120F] text-[#14120F] hover:text-[#F6F3EC] border border-[#DCD4C4] hover:border-[#B08D3F] rounded-xl text-left transition-all cursor-pointer group"
                >
                  <div className="font-display text-sm font-bold group-hover:text-[#E0C068]">
                    {preset.label}
                  </div>
                  <div className="font-mono text-[11px] text-[#14120F]/65 group-hover:text-[#F6F3EC]/70 mt-0.5 truncate">
                    {preset.subtitle}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* 2-Column Route & Map Workspace */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* LEFT COLUMN (7 cols): Search/Add Stops, Arrange Sequence, Schedule & Style */}
            <div className="lg:col-span-7 space-y-8">
              {/* Step 1: Search & Visual Destination Catalog */}
              <div className="bg-[#EFEAE0] border border-[#DCD4C4] rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-[11px] text-[#1F4C4C] uppercase tracking-wider font-bold block">
                      STEP 01 · CHOOSE DESTINATIONS
                    </span>
                    <h2 className="font-display text-2xl font-bold text-[#14120F]">
                      Search &amp; Add Stops to Your Journey
                    </h2>
                  </div>
                  <span className="font-mono text-xs text-[#14120F]/65">
                    {stops.length} {stops.length === 1 ? "stop" : "stops"} in route
                  </span>
                </div>

                {/* YouTube / Google-Style Search Autocomplete Bar */}
                <div ref={searchContainerRef} className="relative">
                  <form
                    onSubmit={handleSubmitCustomSearch}
                    className="flex flex-col sm:flex-row gap-2.5"
                  >
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-[#B08D3F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        role="combobox"
                        aria-expanded={searchFocused}
                        aria-autocomplete="list"
                        aria-controls="place-suggestions-listbox"
                        value={placeQuery}
                        onFocus={() => setSearchFocused(true)}
                        onChange={(e) => {
                          setPlaceQuery(e.target.value);
                          setSearchFocused(true);
                          setHighlightedIdx(-1);
                        }}
                        onKeyDown={handleSearchKeyDown}
                        placeholder="Search any place in India (e.g. Sringeri, Ooty, Goa)..."
                        className="w-full pl-10 pr-9 py-3 bg-[#F6F3EC] border border-[#DCD4C4] focus:border-[#B08D3F] rounded-xl text-sm font-body text-[#14120F] placeholder:text-stone-500 focus:outline-none shadow-inner"
                      />
                      {placeQuery && (
                        <button
                          type="button"
                          onClick={() => {
                            setPlaceQuery("");
                            setHighlightedIdx(-1);
                          }}
                          aria-label="Clear search query"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-[#14120F] cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <button
                      type="submit"
                      className="px-4 py-3 rounded-xl bg-[#14120F] hover:bg-[#B08D3F] text-[#E0C068] hover:text-[#14120F] border border-[#B08D3F] font-body text-xs font-bold uppercase tracking-wide flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add Stop</span>
                    </button>
                  </form>

                  {/* Live Autocomplete Suggestions Dropdown */}
                  {searchFocused &&
                    (searchSuggestions.length > 0 || placeQuery.trim().length > 0) && (
                      <div
                        id="place-suggestions-listbox"
                        role="listbox"
                        className="absolute left-0 right-0 z-30 mt-1.5 bg-[#F6F3EC] border-2 border-[#B08D3F] rounded-xl shadow-2xl overflow-hidden max-h-80 overflow-y-auto"
                      >
                        <div className="px-3.5 py-2 bg-[#EFEAE0] border-b border-[#DCD4C4] font-mono text-[10px] font-bold uppercase tracking-wider text-[#1F4C4C]">
                          {placeQuery.trim()
                            ? `Matching Indian Destinations (${searchSuggestions.length})`
                            : "Popular Places & Quick Suggestions"}
                        </div>

                        {searchSuggestions.map((place, idx) => {
                          const alreadyAdded = selectedDestinationIds.has(place.id);
                          const isHighlighted = highlightedIdx === idx;
                          return (
                            <button
                              key={place.id}
                              type="button"
                              role="option"
                              aria-selected={isHighlighted}
                              onClick={() => handleSelectSuggestion(place)}
                              onMouseEnter={() => setHighlightedIdx(idx)}
                              className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-3 border-b border-[#DCD4C4]/50 transition-colors cursor-pointer ${
                                isHighlighted
                                  ? "bg-[#EFEAE0]"
                                  : "hover:bg-[#EFEAE0]/70"
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <MapPin className="w-4 h-4 text-[#B08D3F] shrink-0" />
                                <div className="min-w-0">
                                  <div className="font-body text-sm text-[#14120F] truncate">
                                    <HighlightedMatch
                                      text={place.name}
                                      query={placeQuery}
                                    />
                                  </div>
                                  <div className="font-mono text-[10px] text-[#14120F]/60 truncate">
                                    {place.regionLabel}
                                  </div>
                                </div>
                              </div>

                              <span
                                className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold uppercase shrink-0 ${
                                  alreadyAdded
                                    ? "bg-[#1F4C4C]/15 text-[#1F4C4C]"
                                    : "bg-[#14120F] text-[#E0C068]"
                                }`}
                              >
                                {alreadyAdded ? "Added" : "+ Add"}
                              </span>
                            </button>
                          );
                        })}

                        {placeQuery.trim().length > 0 && (
                          <button
                            type="button"
                            role="option"
                            aria-selected={highlightedIdx === searchSuggestions.length}
                            onClick={() => {
                              setStops((prev) => [
                                ...prev,
                                createCustomStop(placeQuery.trim(), nextUid()),
                              ]);
                              setPlaceQuery("");
                              setSearchFocused(false);
                              setHighlightedIdx(-1);
                            }}
                            onMouseEnter={() =>
                              setHighlightedIdx(searchSuggestions.length)
                            }
                            className={`w-full px-3.5 py-3 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                              highlightedIdx === searchSuggestions.length
                                ? "bg-[#EFEAE0]"
                                : "bg-[#F6F3EC] hover:bg-[#EFEAE0]/70"
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <Plus className="w-4 h-4 text-[#1F4C4C] shrink-0" />
                              <span className="font-body text-xs sm:text-sm text-[#14120F] truncate">
                                Add <strong>&ldquo;{placeQuery.trim()}&rdquo;</strong> as custom address / stop
                              </span>
                            </div>
                            <span className="font-mono text-[10px] text-[#1F4C4C] font-bold uppercase shrink-0">
                              Custom Stop
                            </span>
                          </button>
                        )}
                      </div>
                    )}
                </div>

                {/* Category Filter Tabs */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {CATEGORY_TABS.map((cat) => {
                    const active = activeCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setActiveCategory(cat.id)}
                        className={`px-3.5 py-1.5 rounded-full font-mono text-xs whitespace-nowrap transition-all cursor-pointer border ${
                          active
                            ? "bg-[#14120F] text-[#E0C068] border-[#B08D3F] font-bold"
                            : "bg-[#F6F3EC] text-[#14120F]/75 border-[#DCD4C4] hover:border-[#B08D3F]"
                        }`}
                      >
                        {cat.label}
                      </button>
                    );
                  })}
                </div>

                {/* Curated Visual Destination Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[410px] overflow-y-auto pr-1">
                  {filteredDestinations.map((dest) => {
                    const isAdded = selectedDestinationIds.has(dest.id);
                    return (
                      <div
                        key={dest.id}
                        className={`rounded-xl border overflow-hidden transition-all flex items-stretch ${
                          isAdded
                            ? "bg-[#14120F] text-[#F6F3EC] border-[#B08D3F] shadow-md"
                            : "bg-[#F6F3EC] text-[#14120F] border-[#DCD4C4] hover:border-[#B08D3F]"
                        }`}
                      >
                        <div className="relative w-24 min-h-[96px] shrink-0 bg-[#1C1914]">
                          <Image
                            src={dest.imageSrc}
                            alt={dest.imageAlt}
                            fill
                            sizes="96px"
                            className="object-cover"
                          />
                        </div>

                        <div className="p-3 flex-1 min-w-0 flex flex-col justify-between gap-2">
                          <div>
                            <div
                              className={`font-mono text-[10px] uppercase tracking-wider truncate ${
                                isAdded ? "text-[#C9A227]" : "text-[#1F4C4C] font-semibold"
                              }`}
                            >
                              {dest.regionLabel} · {dest.suggestedVisitHours}
                            </div>
                            <div className="font-display text-sm font-bold leading-snug mt-0.5 truncate">
                              {dest.shortName}
                            </div>
                            <p
                              className={`font-body text-[11px] line-clamp-2 mt-0.5 ${
                                isAdded ? "text-[#F6F3EC]/70" : "text-[#14120F]/70"
                              }`}
                            >
                              {dest.description}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleAddDestination(dest)}
                            className={`w-full py-1.5 px-2.5 rounded-lg font-mono text-[11px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                              isAdded
                                ? "bg-[#B08D3F] text-[#14120F] hover:bg-[#E0C068]"
                                : "bg-[#EFEAE0] text-[#14120F] hover:bg-[#14120F] hover:text-[#E0C068] border border-[#DCD4C4]"
                            }`}
                          >
                            {isAdded ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>In Route</span>
                              </>
                            ) : (
                              <>
                                <Plus className="w-3.5 h-3.5" />
                                <span>Add Stop</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Step 2: Reorderable Visual Journey Timeline */}
              <div className="bg-[#EFEAE0] border border-[#DCD4C4] rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="font-mono text-[11px] text-[#1F4C4C] uppercase tracking-wider font-bold block">
                      STEP 02 · ARRANGE ROUTE ORDER
                    </span>
                    <h2 className="font-display text-2xl font-bold text-[#14120F]">
                      Your Journey Sequence
                    </h2>
                  </div>

                  {/* Round Trip vs One-Way Toggle */}
                  <div className="inline-flex items-center p-1 bg-[#F6F3EC] border border-[#DCD4C4] rounded-xl font-mono text-xs">
                    <button
                      type="button"
                      onClick={() => setIsRoundTrip(true)}
                      className={`px-3 py-1.5 rounded-lg font-bold transition-colors cursor-pointer ${
                        isRoundTrip
                          ? "bg-[#14120F] text-[#E0C068]"
                          : "text-[#14120F]/70 hover:text-[#14120F]"
                      }`}
                    >
                      Round Trip
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsRoundTrip(false)}
                      className={`px-3 py-1.5 rounded-lg font-bold transition-colors cursor-pointer ${
                        !isRoundTrip
                          ? "bg-[#14120F] text-[#E0C068]"
                          : "text-[#14120F]/70 hover:text-[#14120F]"
                      }`}
                    >
                      One-Way
                    </button>
                  </div>
                </div>

                <p className="font-body text-xs text-[#14120F]/70">
                  Drag handles on desktop or tap the up/down arrows to rearrange stops. First stop is your pickup point.
                </p>

                <Reorder.Group
                  axis="y"
                  values={stops}
                  onReorder={setStops}
                  className="space-y-2"
                >
                  {stops.map((stop, idx) => {
                    const nextLeg = summary.legs[idx];
                    const hasNextOutboundLeg =
                      idx < stops.length - 1 && nextLeg && !nextLeg.isReturnLeg;
                    return (
                      <Reorder.Item
                        key={stop.uid}
                        value={stop}
                        transition={shouldReduceMotion ? { duration: 0 } : undefined}
                        className="space-y-2"
                      >
                        <div className="p-3 sm:p-3.5 bg-[#F6F3EC] border border-[#DCD4C4] hover:border-[#B08D3F] rounded-xl flex items-center justify-between gap-3 shadow-sm">
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className="hidden sm:flex text-[#14120F]/40 hover:text-[#B08D3F] cursor-grab active:cursor-grabbing shrink-0"
                              title="Drag to reorder"
                            >
                              <GripVertical className="w-4 h-4" />
                            </div>

                            <div
                              className={`w-7 h-7 rounded-full flex items-center justify-center font-mono text-xs font-bold shrink-0 ${
                                idx === 0
                                  ? "bg-[#1F4C4C] text-[#F6F3EC] border border-[#B08D3F]"
                                  : "bg-[#14120F] text-[#E0C068]"
                              }`}
                            >
                              {idx + 1}
                            </div>

                            {stop.imageSrc ? (
                              <div className="relative w-11 h-11 rounded-lg overflow-hidden border border-[#DCD4C4] shrink-0">
                                <Image
                                  src={stop.imageSrc}
                                  alt={stop.imageAlt || stop.name}
                                  fill
                                  sizes="44px"
                                  className="object-cover"
                                />
                              </div>
                            ) : (
                              <div className="w-11 h-11 rounded-lg bg-[#EFEAE0] border border-[#DCD4C4] flex items-center justify-center shrink-0">
                                <MapPin className="w-4 h-4 text-[#B08D3F]" />
                              </div>
                            )}

                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-display text-sm sm:text-base font-bold text-[#14120F] truncate">
                                  {stop.name}
                                </span>
                                {idx === 0 && (
                                  <span className="px-1.5 py-0.5 rounded bg-[#1F4C4C]/10 text-[#1F4C4C] font-mono text-[10px] font-bold uppercase shrink-0">
                                    Start
                                  </span>
                                )}
                              </div>
                              <div className="font-mono text-[11px] text-[#14120F]/60 truncate">
                                {stop.regionLabel}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleMoveStop(idx, -1)}
                              disabled={idx === 0}
                              aria-label={`Move ${stop.shortName} earlier`}
                              className="p-2 rounded-lg bg-[#EFEAE0] hover:bg-[#B08D3F] text-[#14120F] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveStop(idx, 1)}
                              disabled={idx === stops.length - 1}
                              aria-label={`Move ${stop.shortName} later`}
                              className="p-2 rounded-lg bg-[#EFEAE0] hover:bg-[#B08D3F] text-[#14120F] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveStop(stop.uid)}
                              disabled={stops.length <= 1}
                              aria-label={`Remove ${stop.shortName}`}
                              className="p-2 rounded-lg bg-[#EFEAE0] hover:bg-red-100 text-[#14120F]/70 hover:text-red-700 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {hasNextOutboundLeg && (
                          <div className="ml-6 pl-4 border-l-2 border-dashed border-[#B08D3F]/60 py-1 flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#1F4C4C]">
                            <Navigation className="w-3 h-3 text-[#B08D3F]" />
                            {nextLeg.isReliable ? (
                              <span>
                                <strong>~{nextLeg.distanceKm} km</strong> · ~{nextLeg.durationLabel}{" "}
                                <span className="text-[#14120F]/55">({nextLeg.roadCharacter})</span>
                              </span>
                            ) : (
                              <span className="text-[#14120F]/70">{nextLeg.roadCharacter}</span>
                            )}
                          </div>
                        )}
                      </Reorder.Item>
                    );
                  })}
                </Reorder.Group>

                {isRoundTrip &&
                  stops.length >= 2 &&
                  summary.legs[summary.legs.length - 1]?.isReturnLeg && (
                    <div className="p-3 bg-[#1F4C4C]/10 border border-[#1F4C4C]/30 rounded-xl flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-[#1F4C4C]">
                      <span className="flex items-center gap-2 font-bold">
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Return to {stops[0].shortName}</span>
                      </span>
                      <span>
                        {summary.legs[summary.legs.length - 1].isReliable
                          ? `~${summary.legs[summary.legs.length - 1].distanceKm} km · ~${summary.legs[summary.legs.length - 1].durationLabel}`
                          : "Confirmed on WhatsApp"}
                      </span>
                    </div>
                  )}
              </div>

              {/* Step 3: Dates, Timing & Preferences */}
              <div className="bg-[#EFEAE0] border border-[#DCD4C4] rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm">
                <div>
                  <span className="font-mono text-[11px] text-[#1F4C4C] uppercase tracking-wider font-bold block">
                    STEP 03 · DATES &amp; PREFERENCES
                  </span>
                  <h2 className="font-display text-2xl font-bold text-[#14120F]">
                    Schedule &amp; Travel Style
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="planner-from-date"
                      className="block font-body text-xs font-semibold text-[#1F4C4C] uppercase tracking-wider mb-1.5"
                    >
                      Departure Date (From)
                    </label>
                    <ModernDatePicker
                      id="planner-from-date"
                      value={fromDate}
                      onChange={setFromDate}
                      placeholder="Select departure date"
                      label="Departure Date"
                      theme="light"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="planner-to-date"
                      className="block font-body text-xs font-semibold text-[#1F4C4C] uppercase tracking-wider mb-1.5"
                    >
                      Return Date (To)
                    </label>
                    <ModernDatePicker
                      id="planner-to-date"
                      value={toDate}
                      onChange={setToDate}
                      minDate={fromDate ? parseDateString(fromDate) : null}
                      isReturn={true}
                      placeholder="Select return date"
                      label="Return Date"
                      theme="light"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="planner-pickup-time"
                    className="block font-body text-xs font-semibold text-[#1F4C4C] uppercase tracking-wider mb-1.5"
                  >
                    Preferred Pickup Time (Optional)
                  </label>
                  <ModernTimePicker
                    id="planner-pickup-time"
                    value={pickupTime}
                    onChange={setPickupTime}
                    theme="light"
                  />
                </div>

                <div className="space-y-2">
                  <span className="block font-body text-xs font-semibold text-[#1F4C4C] uppercase tracking-wider">
                    Journey Pace
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {TRAVEL_STYLES.map((style) => {
                      const active = travelStyle === style;
                      return (
                        <button
                          key={style}
                          type="button"
                          onClick={() => setTravelStyle(style)}
                          className={`px-3.5 py-2.5 rounded-xl text-left font-body text-xs font-semibold transition-all cursor-pointer border ${
                            active
                              ? "bg-[#14120F] text-[#E0C068] border-[#B08D3F]"
                              : "bg-[#F6F3EC] text-[#14120F]/80 border-[#DCD4C4] hover:border-[#B08D3F]"
                          }`}
                        >
                          {style}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="block font-body text-xs font-semibold text-[#1F4C4C] uppercase tracking-wider">
                    Special Preferences
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {PREFERENCE_TAGS.map((tag) => {
                      const active = selectedPrefs.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => togglePreference(tag)}
                          className={`px-3 py-1.5 rounded-full font-body text-xs font-medium transition-all cursor-pointer border inline-flex items-center gap-1.5 ${
                            active
                              ? "bg-[#1F4C4C] text-[#F6F3EC] border-[#1F4C4C]"
                              : "bg-[#F6F3EC] text-[#14120F]/80 border-[#DCD4C4] hover:border-[#B08D3F]"
                          }`}
                        >
                          {active && <Check className="w-3 h-3 text-[#E0C068]" />}
                          <span>{tag}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="planner-notes"
                    className="block font-body text-xs font-semibold text-[#1F4C4C] uppercase tracking-wider mb-1.5"
                  >
                    Additional Notes / Pooja or Flight Timings
                  </label>
                  <textarea
                    id="planner-notes"
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Share specific temple darshan times, hotel pickups, or flight numbers..."
                    className="w-full px-4 py-2.5 bg-[#F6F3EC] border border-[#DCD4C4] focus:border-[#B08D3F] rounded-lg text-sm font-body text-[#14120F] placeholder:text-stone-400 focus:outline-none resize-none"
                  />
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN (5 cols, sticky): Full-India Interactive Map + Live Route Telemetry */}
            <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-4">
              <TripMapCanvas
                stops={stops}
                isRoundTrip={isRoundTrip}
                summary={summary}
                onAddDestination={handleAddDestination}
                onAddPlaceStop={handleAddPlaceStop}
                onRemoveStop={handleRemoveStop}
              />

              {/* Compact Route Telemetry Strip */}
              <div className="bg-[#EFEAE0] border border-[#DCD4C4] rounded-2xl p-4 space-y-3 shadow-sm">
                <div className="grid grid-cols-3 gap-2.5 text-center">
                  <div className="p-2.5 bg-[#F6F3EC] border border-[#DCD4C4] rounded-xl">
                    <div className="font-mono text-[10px] text-[#14120F]/60 uppercase">Stops</div>
                    <div className="font-display text-lg font-bold text-[#14120F]">
                      {stops.length}
                    </div>
                  </div>
                  <div className="p-2.5 bg-[#F6F3EC] border border-[#DCD4C4] rounded-xl">
                    <div className="font-mono text-[10px] text-[#14120F]/60 uppercase">Est. Dist</div>
                    <div className="font-display text-lg font-bold text-[#1F4C4C]">
                      {summary.mappedLegCount > 0
                        ? `~${summary.totalMappedDistanceKm} km`
                        : "Custom"}
                    </div>
                  </div>
                  <div className="p-2.5 bg-[#F6F3EC] border border-[#DCD4C4] rounded-xl">
                    <div className="font-mono text-[10px] text-[#14120F]/60 uppercase">Drive Time</div>
                    <div className="font-display text-lg font-bold text-[#14120F]">
                      {summary.mappedLegCount > 0 ? `~${summary.totalDurationLabel}` : "TBA"}
                    </div>
                  </div>
                </div>

                <div className="text-xs font-body text-[#14120F]/80 flex items-start gap-2">
                  <Route className="w-4 h-4 text-[#1F4C4C] shrink-0 mt-0.5" />
                  <span className="leading-snug">
                    {stops.map((s) => s.shortName).join(" ➔ ")}
                    {isRoundTrip && stops.length > 1 ? ` ➔ ${stops[0].shortName}` : ""}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION B: Full-Width Smart Vehicle Matchmaking (Find Your Perfect Ride) */}
      <section className="py-14 sm:py-20 bg-[#F6F3EC] border-b border-[#DCD4C4]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-[#1F4C4C]">
                <Car className="w-4 h-4 text-[#B08D3F]" />
                <span>STEP 04 · FIND YOUR PERFECT RIDE</span>
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#14120F]">
                Match the Best Vehicle to Your Trip
              </h2>
              <p className="font-body text-sm sm:text-base text-[#14120F]/80">
                Set your traveler count and luggage below to preview our Smart Best Match, capacity gauges, and alternative vehicle options across the full width.
              </p>
            </div>

            {summary.hasGhatTerrain && (
              <span className="px-3.5 py-1.5 rounded-full bg-[#1F4C4C]/10 border border-[#1F4C4C]/30 font-mono text-xs font-semibold text-[#1F4C4C]">
                Western Ghats route comfort factored in
              </span>
            )}
          </div>

          <VehicleRecommender
            mode="embedded"
            passengers={passengers}
            luggageCount={luggageCount}
            luggageSize={luggageSize}
            hasGhatTerrain={summary.hasGhatTerrain}
            selectedVehicleId={chosenVehicleId}
            onPassengersChange={(v) => {
              setPassengers(v);
              setChosenVehicleId(null);
            }}
            onLuggageCountChange={(v) => {
              setLuggageCount(v);
              setChosenVehicleId(null);
            }}
            onLuggageSizeChange={(v) => {
              setLuggageSize(v);
              setChosenVehicleId(null);
            }}
            onSelectVehicle={(ev) => setChosenVehicleId(ev.vehicle.id)}
          />
        </div>
      </section>

      {/* SECTION C: Dedicated Full-Width "Ready to Book Your Route" Section */}
      <section className="py-14 sm:py-20 bg-[#EFEAE0]/60 border-b border-[#DCD4C4]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-[#EFEAE0] border-2 border-[#B08D3F] rounded-2xl p-6 sm:p-8 lg:p-10 shadow-xl space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#DCD4C4]">
              <div>
                <span className="font-mono text-xs text-[#1F4C4C] uppercase tracking-wider font-bold block">
                  FINAL STEP · ITINERARY MANIFEST
                </span>
                <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-[#14120F]">
                  Ready to Book Your Route
                </h2>
              </div>

              <span className="px-3.5 py-1.5 rounded-lg bg-[#14120F] text-[#E0C068] font-mono text-xs font-bold uppercase tracking-wider">
                {isRoundTrip ? "Round Trip" : "One-Way"} · {stops.length}{" "}
                {stops.length === 1 ? "Stop" : "Stops"}
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left 7 Cols: Complete Route & Preferences Manifest */}
              <div className="lg:col-span-7 space-y-5">
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="p-3.5 bg-[#F6F3EC] border border-[#DCD4C4] rounded-xl">
                    <div className="font-mono text-[10px] text-[#14120F]/60 uppercase">
                      Stops
                    </div>
                    <div className="font-display text-xl sm:text-2xl font-bold text-[#14120F]">
                      {stops.length}
                    </div>
                  </div>
                  <div className="p-3.5 bg-[#F6F3EC] border border-[#DCD4C4] rounded-xl">
                    <div className="font-mono text-[10px] text-[#14120F]/60 uppercase">
                      Est. Distance
                    </div>
                    <div className="font-display text-xl sm:text-2xl font-bold text-[#1F4C4C]">
                      {summary.mappedLegCount > 0
                        ? `~${summary.totalMappedDistanceKm} km`
                        : "Custom"}
                    </div>
                  </div>
                  <div className="p-3.5 bg-[#F6F3EC] border border-[#DCD4C4] rounded-xl">
                    <div className="font-mono text-[10px] text-[#14120F]/60 uppercase">
                      Drive Time
                    </div>
                    <div className="font-display text-xl sm:text-2xl font-bold text-[#14120F]">
                      {summary.mappedLegCount > 0 ? `~${summary.totalDurationLabel}` : "TBA"}
                    </div>
                  </div>
                </div>

                {!summary.allLegsReliable && summary.unmappedLegCount > 0 && (
                  <p className="font-mono text-xs text-[#14120F]/75 bg-[#F6F3EC] p-3 rounded-xl border border-[#DCD4C4]">
                    Distance &amp; timing shown for mapped stops; R Ramesh will confirm exact distance for custom locations.
                  </p>
                )}

                <div className="p-4 sm:p-5 bg-[#F6F3EC] border border-[#DCD4C4] rounded-xl space-y-3 text-sm font-body">
                  <div className="flex items-start gap-2.5">
                    <Route className="w-4 h-4 text-[#1F4C4C] shrink-0 mt-1" />
                    <div>
                      <span className="font-semibold text-[#14120F]">Route: </span>
                      <span className="text-[#14120F]/85">
                        {stops.map((s) => s.shortName).join(" ➔ ")}
                        {isRoundTrip && stops.length > 1 ? ` ➔ ${stops[0].shortName}` : ""}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <Calendar className="w-4 h-4 text-[#1F4C4C] shrink-0 mt-1" />
                    <div>
                      <span className="font-semibold text-[#14120F]">Dates &amp; Time: </span>
                      <span className="text-[#14120F]/85">
                        {formatDateRangeLabel(fromDate, toDate)}
                        {pickupTime ? ` · ${pickupTime}` : ""}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <Car className="w-4 h-4 text-[#1F4C4C] shrink-0 mt-1" />
                    <div>
                      <span className="font-semibold text-[#14120F]">Selected Ride: </span>
                      <span className="text-[#14120F]/85">
                        {selectedVehicleDisplayName} · {passengers} Pax · {rideResult.luggageSummaryLabel}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <SlidersHorizontal className="w-4 h-4 text-[#1F4C4C] shrink-0 mt-1" />
                    <div>
                      <span className="font-semibold text-[#14120F]">Pace &amp; Preferences: </span>
                      <span className="text-[#14120F]/85">
                        {travelStyle}
                        {selectedPrefs.length > 0 ? ` · ${selectedPrefs.join(", ")}` : ""}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right 5 Cols: Contact Info & Dispatch Actions */}
              <div className="lg:col-span-5 bg-[#F6F3EC] border border-[#DCD4C4] rounded-xl p-5 sm:p-6 space-y-4">
                <div className="space-y-1">
                  <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#1F4C4C]">
                    SEND DIRECTLY TO R RAMESH
                  </div>
                  <p className="font-body text-xs text-[#14120F]/75">
                    Optional: add your name &amp; contact number, then dispatch your full itinerary directly on WhatsApp or carry it into the enquiry form.
                  </p>
                </div>

                <div className="space-y-2.5">
                  <input
                    type="text"
                    value={passengerName}
                    onChange={(e) => setPassengerName(e.target.value)}
                    placeholder="Your Name (optional)"
                    aria-label="Your Name"
                    className="w-full px-3.5 py-2.5 bg-white border border-[#DCD4C4] focus:border-[#B08D3F] rounded-lg text-sm font-body text-[#14120F] placeholder:text-stone-400 focus:outline-none"
                  />
                  <input
                    type="tel"
                    value={passengerPhone}
                    onChange={(e) => setPassengerPhone(e.target.value)}
                    placeholder="Phone / WhatsApp Number (optional)"
                    aria-label="Phone or WhatsApp Number"
                    className="w-full px-3.5 py-2.5 bg-white border border-[#DCD4C4] focus:border-[#B08D3F] rounded-lg text-sm font-body text-[#14120F] placeholder:text-stone-400 focus:outline-none"
                  />
                </div>

                {sentConfirmation && (
                  <div className="p-3 bg-[#1F4C4C]/10 border border-[#2E6B6B] rounded-lg flex items-center gap-2 text-xs font-body text-[#143535]">
                    <CheckCircle2 className="w-4 h-4 text-[#2E6B6B] shrink-0" />
                    <span>
                      Itinerary saved (Ref <strong>{sentConfirmation}</strong>) and opened in WhatsApp!
                    </span>
                  </div>
                )}

                <div className="space-y-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handleSendWhatsApp}
                    className="w-full h-12 px-5 rounded-xl bg-[#14120F] hover:bg-[#B08D3F] text-[#E0C068] hover:text-[#14120F] border-2 border-[#B08D3F] hover:border-[#E0C068] font-body text-xs sm:text-sm font-bold uppercase tracking-wide flex items-center justify-center gap-2.5 transition-all shadow-lg cursor-pointer"
                  >
                    <WhatsAppIcon className="w-4 h-4 shrink-0" withOriginalColor />
                    <span>Send Customized Itinerary on WhatsApp</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCarryToEnquiryForm}
                    className="w-full h-11 px-4 rounded-xl bg-[#EFEAE0] hover:bg-[#E5DFD1] text-[#14120F] border border-[#DCD4C4] hover:border-[#B08D3F] font-body text-xs font-bold uppercase tracking-wide flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <span>Carry Itinerary to Enquiry Form</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
