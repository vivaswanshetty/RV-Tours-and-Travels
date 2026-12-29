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
  Loader2,
  Flag,
} from "lucide-react";
import {
  TRIP_DESTINATIONS,
  SEARCHABLE_INDIA_PLACES,
  PRESET_ITINERARIES,
  TRAVEL_STYLES,
  PREFERENCE_TAGS,
  calculateItinerarySummary,
  buildMappedRouteKey,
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
import TripMapCanvas, { type LiveRouteMetrics } from "./TripMapCanvas";
import WhatsAppIcon from "./WhatsAppIcon";

const CATEGORY_TABS: { id: "all" | DestinationCategory; label: string }[] = [
  { id: "all", label: "All Stops" },
  { id: "temples", label: "Sacred Temples" },
  { id: "coastal", label: "Coastal & Beaches" },
  { id: "ghats", label: "Western Ghats" },
  { id: "heritage", label: "Heritage & Cities" },
  { id: "transit", label: "Airports" },
];

const QUICK_PICKUP_IDS = [
  { id: "udupi", label: "Udupi City" },
  { id: "manipal", label: "Manipal" },
  { id: "mangalore-ixe", label: "Mangalore Airport (IXE)" },
  { id: "mangalore-city", label: "Mangalore City" },
  { id: "kundapura", label: "Kundapura" },
  { id: "bengaluru", label: "Bengaluru" },
  { id: "goa", label: "Goa" },
] as const;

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

interface PlaceSearchComboboxProps {
  placeholder: string;
  actionLabel: string;
  onSelectMappedPlace: (place: SearchableIndiaPlace) => void;
  onSubmitCustomText: (text: string) => void;
  selectedIds?: Set<string | null>;
  listboxId: string;
  ariaLabel: string;
}

function PlaceSearchCombobox({
  placeholder,
  actionLabel,
  onSelectMappedPlace,
  onSubmitCustomText,
  selectedIds,
  listboxId,
  ariaLabel,
}: PlaceSearchComboboxProps) {
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(-1);
  const [remotePlaces, setRemotePlaces] = useState<SearchableIndiaPlace[]>([]);
  const [isSearchingRemote, setIsSearchingRemote] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setFocused(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const localMatches = useMemo(() => searchIndianPlaces(query, 6), [query]);

  // Live Nominatim + Photon fallback search when typing 3+ chars for reliable All-India coverage
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 3) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsSearchingRemote(true);
      try {
        let parsed: SearchableIndiaPlace[] = [];

        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=in&limit=5&addressdetails=1&q=${encodeURIComponent(
              trimmed
            )}`,
            { signal: controller.signal }
          );
          if (res.ok) {
            const items = await res.json();
            if (Array.isArray(items)) {
              parsed = items
                .map((item: Record<string, unknown>, idx: number): SearchableIndiaPlace | null => {
                  const lat = Number(item.lat);
                  const lng = Number(item.lon);
                  if (Number.isNaN(lat) || Number.isNaN(lng)) return null;
                  const display = String(item.display_name || "");
                  const parts = display.split(",").map((s) => s.trim()).filter(Boolean);
                  const shortName = parts[0] || trimmed;
                  const regionLabel = parts.slice(1, 3).join(", ") || "India";
                  return {
                    id: `osm-${String(item.place_id || idx)}`,
                    name: parts.slice(0, 2).join(", ") || shortName,
                    shortName,
                    regionLabel,
                    category: "heritage",
                    lat,
                    lng,
                    terrain: "highway",
                  };
                })
                .filter((x): x is SearchableIndiaPlace => x !== null);
            }
          }
        } catch (err) {
          if ((err as Error)?.name === "AbortError") return;
        }

        if (parsed.length === 0 && !controller.signal.aborted) {
          const photonRes = await fetch(
            `https://photon.komoot.io/api/?q=${encodeURIComponent(trimmed + " India")}&limit=5`,
            { signal: controller.signal }
          );
          if (photonRes.ok) {
            const json = await photonRes.json();
            const features = Array.isArray(json?.features) ? json.features : [];
            parsed = features
              .map((f: Record<string, unknown>, idx: number): SearchableIndiaPlace | null => {
                const geom = f.geometry as { coordinates?: [number, number] } | undefined;
                const props = f.properties as Record<string, unknown> | undefined;
                const coords = geom?.coordinates;
                if (!coords || coords.length < 2) return null;
                const lng = Number(coords[0]);
                const lat = Number(coords[1]);
                if (Number.isNaN(lat) || Number.isNaN(lng)) return null;
                const shortName = String(props?.name || props?.city || trimmed);
                const regionLabel =
                  [props?.state, props?.country].filter(Boolean).join(", ") || "India";
                return {
                  id: `photon-${String(props?.osm_id || idx)}`,
                  name: [shortName, props?.state].filter(Boolean).join(", "),
                  shortName,
                  regionLabel,
                  category: "heritage",
                  lat,
                  lng,
                  terrain: "highway",
                };
              })
              .filter((x: SearchableIndiaPlace | null): x is SearchableIndiaPlace => x !== null);
          }
        }

        setRemotePlaces(parsed);
      } catch {
        setRemotePlaces([]);
      } finally {
        setIsSearchingRemote(false);
      }
    }, 320);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const activeSearchingRemote = query.trim().length >= 3 ? isSearchingRemote : false;

  const combinedMatches = useMemo(() => {
    const activeRemotePlaces = query.trim().length >= 3 ? remotePlaces : [];
    const seenNames = new Set(localMatches.map((p) => p.shortName.toLowerCase()));
    const dedupedRemote = activeRemotePlaces.filter(
      (r) => !seenNames.has(r.shortName.toLowerCase())
    );
    return [...localMatches, ...dedupedRemote].slice(0, 8);
  }, [localMatches, remotePlaces, query]);

  const chooseMapped = (place: SearchableIndiaPlace) => {
    onSelectMappedPlace(place);
    setQuery("");
    setFocused(false);
    setHighlightedIdx(-1);
  };

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (highlightedIdx >= 0 && highlightedIdx < combinedMatches.length) {
      chooseMapped(combinedMatches[highlightedIdx]);
      return;
    }
    const trimmed = query.trim();
    if (!trimmed) return;

    const exact = combinedMatches.find(
      (p) =>
        p.shortName.toLowerCase() === trimmed.toLowerCase() ||
        p.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (exact) {
      chooseMapped(exact);
      return;
    }

    onSubmitCustomText(trimmed);
    setQuery("");
    setFocused(false);
    setHighlightedIdx(-1);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const total = combinedMatches.length + (query.trim().length > 0 ? 1 : 0);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setFocused(true);
      setHighlightedIdx((prev) => (prev + 1) % Math.max(1, total));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev <= 0 ? Math.max(0, total - 1) : prev - 1));
    } else if (e.key === "Escape") {
      setFocused(false);
      setHighlightedIdx(-1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (highlightedIdx === combinedMatches.length && query.trim()) {
        onSubmitCustomText(query.trim());
        setQuery("");
        setFocused(false);
        setHighlightedIdx(-1);
      } else {
        handleSubmit();
      }
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#B08D3F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            role="combobox"
            aria-label={ariaLabel}
            aria-expanded={focused}
            aria-autocomplete="list"
            aria-controls={listboxId}
            value={query}
            onFocus={() => setFocused(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setFocused(true);
              setHighlightedIdx(-1);
            }}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            className="w-full pl-10 pr-9 py-3 bg-[#F6F3EC] border border-[#DCD4C4] focus:border-[#B08D3F] rounded-xl text-sm font-body text-[#14120F] placeholder:text-stone-500 focus:outline-none shadow-inner"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setHighlightedIdx(-1);
              }}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-[#14120F] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <button
          type="submit"
          className="px-5 py-3 rounded-xl bg-[#14120F] hover:bg-[#B08D3F] text-[#E0C068] hover:text-[#14120F] border border-[#B08D3F] font-body text-xs font-bold uppercase tracking-wide flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>{actionLabel}</span>
        </button>
      </form>

      {focused && (combinedMatches.length > 0 || query.trim().length > 0) && (
        <div
          id={listboxId}
          role="listbox"
          className="absolute left-0 right-0 z-[500] mt-1.5 bg-[#F6F3EC]/95 backdrop-blur-xl border-2 border-[#B08D3F]/85 rounded-2xl shadow-2xl overflow-hidden max-h-80 overflow-y-auto"
        >
          <div className="px-3.5 py-2 bg-[#EFEAE0] border-b border-[#DCD4C4] flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-wider text-[#1F4C4C]">
            <span>
              {query.trim()
                ? `Matching Places Across India (${combinedMatches.length})`
                : "Popular Places & Quick Suggestions"}
            </span>
            {activeSearchingRemote && (
              <span className="inline-flex items-center gap-1 text-[#B08D3F]">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>Searching map...</span>
              </span>
            )}
          </div>

          {combinedMatches.map((place, idx) => {
            const alreadyAdded = selectedIds ? selectedIds.has(place.id) : false;
            const isHighlighted = highlightedIdx === idx;
            return (
              <button
                key={place.id}
                type="button"
                role="option"
                aria-selected={isHighlighted}
                onClick={() => chooseMapped(place)}
                onMouseEnter={() => setHighlightedIdx(idx)}
                className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-3 border-b border-[#DCD4C4]/50 transition-colors cursor-pointer ${
                  isHighlighted ? "bg-[#EFEAE0]" : "hover:bg-[#EFEAE0]/70"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <MapPin className="w-4 h-4 text-[#B08D3F] shrink-0" />
                  <div className="min-w-0">
                    <div className="font-body text-sm text-[#14120F] truncate">
                      <HighlightedMatch text={place.name} query={query} />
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
                  {alreadyAdded ? "Added" : "+ Select"}
                </span>
              </button>
            );
          })}

          {query.trim().length > 0 && (
            <button
              type="button"
              role="option"
              aria-selected={highlightedIdx === combinedMatches.length}
              onClick={() => {
                onSubmitCustomText(query.trim());
                setQuery("");
                setFocused(false);
                setHighlightedIdx(-1);
              }}
              onMouseEnter={() => setHighlightedIdx(combinedMatches.length)}
              className={`w-full px-3.5 py-3 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                highlightedIdx === combinedMatches.length
                  ? "bg-[#EFEAE0]"
                  : "bg-[#F6F3EC] hover:bg-[#EFEAE0]/70"
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Plus className="w-4 h-4 text-[#1F4C4C] shrink-0" />
                <span className="font-body text-xs sm:text-sm text-[#14120F] truncate">
                  Use <strong>&ldquo;{query.trim()}&rdquo;</strong> as custom location
                </span>
              </div>
              <span className="font-mono text-[10px] text-[#1F4C4C] font-bold uppercase shrink-0">
                Custom
              </span>
            </button>
          )}
        </div>
      )}
    </div>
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

  // Start completely raw with zero pre-filled route stops so every customer plans their own trip
  const [stops, setStops] = useState<ItineraryStop[]>([]);
  const [resetCount, setResetCount] = useState(0);

  const [isRoundTrip, setIsRoundTrip] = useState(true);
  const [activeCategory, setActiveCategory] = useState<"all" | DestinationCategory>("all");
  const [liveMetrics, setLiveMetrics] = useState<LiveRouteMetrics | null>(null);

  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [pickupTime, setPickupTime] = useState("");
  const [travelStyle, setTravelStyle] = useState<string>(TRAVEL_STYLES[0]);
  const [selectedPrefs, setSelectedPrefs] = useState<string[]>([]);
  const [notes, setNotes] = useState("");

  // Smart Ride state (integrated with VehicleRecommender)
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

  const [passengerName, setPassengerName] = useState("");
  const [passengerPhone, setPassengerPhone] = useState("");
  const [sentConfirmation, setSentConfirmation] = useState<string | null>(null);
  const nextUidRef = useRef(1);

  const nextUid = () => String(nextUidRef.current++);

  const pickupStop = stops[0];

  const summary = useMemo(
    () => calculateItinerarySummary(stops, isRoundTrip),
    [stops, isRoundTrip]
  );

  const currentRouteKey = useMemo(
    () => buildMappedRouteKey(stops, isRoundTrip),
    [stops, isRoundTrip]
  );

  const hasLiveRoadMetrics = Boolean(
    liveMetrics &&
      liveMetrics.routeKey === currentRouteKey &&
      summary.allLegsReliable &&
      liveMetrics.legs.length === summary.legs.length
  );

  // Use synchronized per-leg OSRM metrics when all stops are mapped and current route matches; otherwise fallback seamlessly
  const effectiveSummary = useMemo(() => {
    if (!hasLiveRoadMetrics || !liveMetrics) return summary;
    const syncedLegs = summary.legs.map((leg, i) => {
      const liveLeg = liveMetrics.legs[i];
      if (!liveLeg) return leg;
      return {
        ...leg,
        distanceKm: liveLeg.distanceKm,
        durationMinutes: liveLeg.durationMinutes,
        durationLabel: liveLeg.durationLabel,
      };
    });
    return {
      ...summary,
      legs: syncedLegs,
      totalMappedDistanceKm: liveMetrics.distanceKm,
      totalMappedDurationMinutes: liveMetrics.durationMinutes,
      totalDurationLabel: liveMetrics.durationLabel,
    };
  }, [summary, hasLiveRoadMetrics, liveMetrics]);

  const effectiveDistanceKm = effectiveSummary.totalMappedDistanceKm;
  const effectiveDurationLabel = effectiveSummary.totalDurationLabel;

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

  // Set flexible initial pickup / starting stop (replaces Stop #1 without wiping destinations)
  const setPickupStop = (newPickup: ItineraryStop) => {
    setStops((prev) => {
      const rest = prev
        .slice(1)
        .filter(
          (s) =>
            !newPickup.destinationId ||
            s.destinationId !== newPickup.destinationId
        );
      return [newPickup, ...rest];
    });
  };

  const handleQuickPickupChip = (id: string) => {
    const curated = destMap.get(id);
    if (curated) {
      setPickupStop(destinationToStop(curated, `pickup-${nextUid()}`));
      return;
    }
    const found = SEARCHABLE_INDIA_PLACES.find((p) => p.id === id);
    if (found) {
      setPickupStop(searchablePlaceToStop(found, `pickup-${nextUid()}`));
    }
  };

  // Apply quick-start template while preserving the customer's chosen Pickup Point as Stop #1!
  const handleApplyPreset = (presetId: string) => {
    const preset = PRESET_ITINERARIES.find((p) => p.id === presetId);
    if (!preset) return;

    const templateStops = preset.stopIds
      .map((id, idx) => {
        const dest = destMap.get(id);
        return dest ? destinationToStop(dest, `${nextUid()}-${idx}`) : null;
      })
      .filter((s): s is ItineraryStop => s !== null);

    // Keep user's current flexible pickup point if it differs from template's first stop
    const currentPickup = stops[0];
    if (
      currentPickup &&
      currentPickup.destinationId !== templateStops[0]?.destinationId
    ) {
      const filteredTemplate = templateStops.filter(
        (t) => !currentPickup.destinationId || t.destinationId !== currentPickup.destinationId
      );
      setStops([currentPickup, ...filteredTemplate]);
    } else {
      setStops(templateStops);
    }
    setIsRoundTrip(preset.isRoundTrip);
  };

  const handleAddDestination = (dest: TripDestination) => {
    const existingIdx = stops.findIndex((s) => s.destinationId === dest.id);
    if (existingIdx !== -1) {
      if (existingIdx === 0) return; // Don't accidentally delete pickup point via card toggle
      setStops((prev) => prev.filter((_, i) => i !== existingIdx));
      return;
    }
    setStops((prev) => [...prev, destinationToStop(dest, nextUid())]);
  };

  const handleAddPlaceStop = (newStop: ItineraryStop) => {
    const existingIdx = newStop.destinationId
      ? stops.findIndex((s) => s.destinationId === newStop.destinationId)
      : -1;
    if (existingIdx !== -1) {
      if (existingIdx === 0) return;
      setStops((prev) => prev.filter((_, i) => i !== existingIdx));
      return;
    }
    setStops((prev) => [...prev, newStop]);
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

  const handleMakePickup = (index: number) => {
    if (index <= 0 || index >= stops.length) return;
    setStops((prev) => {
      const next = [...prev];
      const [picked] = next.splice(index, 1);
      return [picked, ...next];
    });
  };

  const handleRemoveStop = (uid: string) => {
    setStops((prev) => prev.filter((s) => s.uid !== uid));
  };

  const handleResetEverything = () => {
    setStops([]);
    setIsRoundTrip(true);
    setActiveCategory("all");
    setLiveMetrics(null);
    setFromDate("");
    setToDate("");
    setPickupTime("");
    setTravelStyle(TRAVEL_STYLES[0]);
    setSelectedPrefs([]);
    setNotes("");
    setPassengers(4);
    setLuggageCount(2);
    setLuggageSize("medium");
    setChosenVehicleId(null);
    setPassengerName("");
    setPassengerPhone("");
    setSentConfirmation(null);
    setResetCount((c) => c + 1);
  };

  const handleFromDateChange = (val: string) => {
    setFromDate(val);
    if (val && toDate) {
      const from = parseDateString(val);
      const to = parseDateString(toDate);
      if (from && to && from > to) {
        setToDate("");
      }
    }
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
      stops.length === 0
        ? "Not selected yet"
        : isRoundTrip && stops.length > 1
        ? `${routeStr} -> Return to ${stops[0].shortName}`
        : routeStr;
    const distPart =
      summary.mappedLegCount > 0
        ? `Est. ${effectiveDistanceKm} km (${effectiveDurationLabel})`
        : "Distance to be confirmed";
    const prefPart = selectedPrefs.length > 0 ? selectedPrefs.join(", ") : "Standard";
    const parts = [
      `Pickup Point: ${stops[0]?.shortName || "To be decided"}`,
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
      summary: effectiveSummary,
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
    const pickupLoc = stops[0]?.shortName || "Flexible Pickup";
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
          effectiveDistanceKm,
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
            effectiveDistanceKm,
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
    const pickupLoc = stops[0]?.shortName || "Flexible Pickup";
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
        effectiveDistanceKm,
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
      {/* SECTION A: Step 01 Pickup + Split Left Picker & Right Sticky Map + Step 04 Schedule */}
      <section className="py-10 sm:py-14 border-b border-[#DCD4C4] relative overflow-x-clip">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          {/* STEP 01: Flexible Pickup / Starting Location + Quick Templates */}
          <div className="liquid-glass-paper border-2 border-[#B08D3F]/65 rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <span className="font-mono text-[11px] text-[#1F4C4C] uppercase tracking-wider font-bold block">
                  STEP 01 · INITIAL PICKUP / STARTING POINT
                </span>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#14120F]">
                  Where should we pick you up to start your trip?
                </h2>
                <p className="font-body text-xs sm:text-sm text-[#14120F]/75 mt-1">
                  Start from Udupi, Mangalore Airport (IXE), Manipal, Bengaluru, Goa, or any pickup address — we pick you up anywhere and begin your journey from there.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 self-start md:self-center shrink-0">
                <div className="px-4 py-2 rounded-full liquid-glass-dark text-[#F6F3EC] border-[#B08D3F]/80 flex items-center gap-2.5">
                  <Flag className="w-4 h-4 text-[#C9A227] shrink-0" />
                  <div>
                    <div className="font-mono text-[10px] text-[#B08D3F] uppercase">
                      CURRENT PICKUP
                    </div>
                    <div className="font-display text-sm font-bold text-[#E0C068] truncate max-w-[170px]">
                      {pickupStop?.shortName || "Not selected yet"}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleResetEverything}
                  className="px-3.5 py-2.5 rounded-full bg-[#EFEAE0] hover:bg-[#14120F] text-[#14120F] hover:text-[#E0C068] border border-[#DCD4C4] hover:border-[#B08D3F] font-mono text-[11px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 transition-all cursor-pointer shadow-sm"
                  title="Reset pickup, route stops, dates, vehicle & all fields"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Everything</span>
                </button>
              </div>
            </div>

            {/* Pickup Search Bar + Quick Pickup Chips */}
            <div className="space-y-3">
              <PlaceSearchCombobox
                placeholder="Type your pickup city, airport, railway station, or hotel..."
                actionLabel="Set Pickup"
                listboxId="pickup-suggestions-listbox"
                ariaLabel="Choose initial pickup location"
                onSelectMappedPlace={(place) =>
                  setPickupStop(searchablePlaceToStop(place, `pickup-${nextUid()}`))
                }
                onSubmitCustomText={(text) =>
                  setPickupStop(createCustomStop(text, `pickup-${nextUid()}`))
                }
              />

              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#1F4C4C]">
                  Popular Pickups:
                </span>
                {QUICK_PICKUP_IDS.map((item) => {
                  const active = pickupStop?.destinationId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleQuickPickupChip(item.id)}
                      className={`px-3 py-1.5 rounded-full font-mono text-xs font-semibold transition-all cursor-pointer border ${
                        active
                          ? "bg-[#1F4C4C] text-[#F6F3EC] border-[#1F4C4C] shadow-sm"
                          : "bg-[#F6F3EC] text-[#14120F]/80 border-[#DCD4C4] hover:border-[#B08D3F]"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quick-Start Route Presets (Preserving User's Pickup Point) */}
            <div className="pt-4 border-t border-[#DCD4C4] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#1F4C4C]">
                  Quick-Start Route Ideas{pickupStop ? ` (Starts from ${pickupStop.shortName})` : ""}:
                </span>
                <button
                  type="button"
                  onClick={handleResetEverything}
                  className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-[#7A5B18] hover:text-[#14120F] uppercase cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset All Stops &amp; Fields</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {PRESET_ITINERARIES.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleApplyPreset(preset.id)}
                    className="p-3 bg-[#F6F3EC]/85 hover:bg-[#14120F] text-[#14120F] hover:text-[#F6F3EC] border border-[#DCD4C4] hover:border-[#B08D3F] rounded-xl text-left transition-all cursor-pointer group"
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
          </div>

          {/* 2-COLUMN SPLIT ROUTE STUDIO: Choose/Search Places on Left + Live Sticky Interactive Map on Right */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            {/* LEFT COLUMN (6 cols): Search/Browse Destinations + Reorderable Sequence */}
            <div id="picker-panel" className="lg:col-span-6 space-y-6">
              {/* STEP 02: Search & Add Destinations */}
              <div className="liquid-glass-paper rounded-2xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-[11px] text-[#1F4C4C] uppercase tracking-wider font-bold block">
                      STEP 02 · SEARCH &amp; ADD DESTINATIONS
                    </span>
                    <h2 className="font-display text-2xl font-bold text-[#14120F]">
                      Pick Places to Visit
                    </h2>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-[#14120F]/65">
                      {stops.length} {stops.length === 1 ? "stop" : "stops"}
                    </span>
                    <a
                      href="#route-map-panel"
                      className="lg:hidden px-2.5 py-1 rounded-full bg-[#14120F] text-[#E0C068] border border-[#B08D3F] font-mono text-[10px] font-bold uppercase"
                    >
                      View Map ↓
                    </a>
                  </div>
                </div>

                {/* Google/YouTube-Style Search Autocomplete */}
                <PlaceSearchCombobox
                  placeholder="Search any place in India (e.g. Sringeri, Ooty, Goa)..."
                  actionLabel="Add Stop"
                  listboxId="stop-suggestions-listbox"
                  ariaLabel="Search destinations to add"
                  selectedIds={selectedDestinationIds}
                  onSelectMappedPlace={(place) =>
                    handleAddPlaceStop(searchablePlaceToStop(place, nextUid()))
                  }
                  onSubmitCustomText={(text) =>
                    setStops((prev) => [...prev, createCustomStop(text, nextUid())])
                  }
                />

                {/* Category Filter Tabs */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {CATEGORY_TABS.map((cat) => {
                    const active = activeCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setActiveCategory(cat.id)}
                        className={`px-3 py-1.5 rounded-full font-mono text-[11px] whitespace-nowrap transition-all cursor-pointer border ${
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

                {/* Visual Destination Grid (2-col on split panel for quick picking) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[380px] overflow-y-auto pr-1">
                  {filteredDestinations.map((dest) => {
                    const isAdded = selectedDestinationIds.has(dest.id);
                    const isPickup = pickupStop?.destinationId === dest.id;
                    return (
                      <div
                        key={dest.id}
                        className={`rounded-xl border overflow-hidden transition-all flex items-stretch ${
                          isAdded
                            ? "liquid-glass-dark text-[#F6F3EC] border-[#B08D3F]/85"
                            : "bg-[#F6F3EC]/85 backdrop-blur-sm text-[#14120F] border-[#DCD4C4] hover:border-[#B08D3F]"
                        }`}
                      >
                        <div className="relative w-20 min-h-[94px] shrink-0 bg-[#1C1914]">
                          <Image
                            src={dest.imageSrc}
                            alt={dest.imageAlt}
                            fill
                            sizes="80px"
                            className="object-cover"
                          />
                        </div>

                        <div className="p-2.5 flex-1 min-w-0 flex flex-col justify-between gap-2">
                          <div>
                            <div
                              className={`font-mono text-[10px] uppercase tracking-wider truncate ${
                                isAdded ? "text-[#C9A227]" : "text-[#1F4C4C] font-semibold"
                              }`}
                            >
                              {dest.suggestedVisitHours}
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
                            disabled={isPickup}
                            onClick={() => handleAddDestination(dest)}
                            className={`w-full py-1.5 px-2 rounded-lg font-mono text-[10px] font-bold uppercase tracking-wider flex items-center justify-center gap-1 transition-colors cursor-pointer disabled:cursor-default ${
                              isPickup
                                ? "bg-[#1F4C4C] text-[#F6F3EC]"
                                : isAdded
                                ? "bg-[#B08D3F] text-[#14120F] hover:bg-[#E0C068]"
                                : "bg-[#EFEAE0] text-[#14120F] hover:bg-[#14120F] hover:text-[#E0C068] border border-[#DCD4C4]"
                            }`}
                          >
                            {isPickup ? (
                              <>
                                <Flag className="w-3 h-3" />
                                <span>Pickup</span>
                              </>
                            ) : isAdded ? (
                              <>
                                <Check className="w-3 h-3" />
                                <span>In Route</span>
                              </>
                            ) : (
                              <>
                                <Plus className="w-3 h-3" />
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

              {/* STEP 03: Reorderable Journey Sequence */}
              <div className="liquid-glass-paper rounded-2xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="font-mono text-[11px] text-[#1F4C4C] uppercase tracking-wider font-bold block">
                      STEP 03 · ARRANGE ROUTE ORDER
                    </span>
                    <h2 className="font-display text-2xl font-bold text-[#14120F]">
                      Your Journey Sequence
                    </h2>
                  </div>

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

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-body text-xs text-[#14120F]/70">
                    Stop #1 is your pickup location. Drag or tap arrows to rearrange stops cleanly.
                  </p>
                  {stops.length > 0 && (
                    <button
                      type="button"
                      onClick={handleResetEverything}
                      className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-[#7A5B18] hover:text-[#14120F] uppercase cursor-pointer transition-colors"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset All</span>
                    </button>
                  )}
                </div>

                {stops.length === 0 ? (
                  <div className="p-5 bg-[#F6F3EC] border border-dashed border-[#B08D3F]/60 rounded-xl text-center space-y-2">
                    <div className="font-display text-base font-bold text-[#14120F]">
                      Your Route Is Empty
                    </div>
                    <p className="font-body text-xs text-[#14120F]/70 max-w-md mx-auto">
                      Choose a pickup point in Step 01, search or click places in Step 02, or tap any pin on the live map to start building your custom itinerary.
                    </p>
                  </div>
                ) : (
                  <Reorder.Group
                    axis="y"
                    values={stops}
                    onReorder={setStops}
                    className="space-y-2"
                  >
                    {stops.map((stop, idx) => {
                      const nextLeg = effectiveSummary.legs[idx];
                      const hasNextOutboundLeg =
                        idx < stops.length - 1 && nextLeg && !nextLeg.isReturnLeg;
                      return (
                        <Reorder.Item
                          key={stop.uid}
                          value={stop}
                          transition={shouldReduceMotion ? { duration: 0 } : undefined}
                          className="space-y-2"
                        >
                          <div className="p-3 bg-[#F6F3EC] border border-[#DCD4C4] hover:border-[#B08D3F] rounded-xl flex items-center justify-between gap-2.5 shadow-sm">
                            <div className="flex items-center gap-2.5 min-w-0">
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
                                <div className="relative w-10 h-10 rounded-lg overflow-hidden border border-[#DCD4C4] shrink-0">
                                  <Image
                                    src={stop.imageSrc}
                                    alt={stop.imageAlt || stop.name}
                                    fill
                                    sizes="40px"
                                    className="object-cover"
                                  />
                                </div>
                              ) : (
                                <div className="w-10 h-10 rounded-lg bg-[#EFEAE0] border border-[#DCD4C4] flex items-center justify-center shrink-0">
                                  <MapPin className="w-4 h-4 text-[#B08D3F]" />
                                </div>
                              )}

                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-display text-sm font-bold text-[#14120F] truncate">
                                    {stop.shortName}
                                  </span>
                                  {idx === 0 && (
                                    <span className="px-1.5 py-0.5 rounded bg-[#1F4C4C] text-[#F6F3EC] font-mono text-[9px] font-bold uppercase shrink-0">
                                      Pickup
                                    </span>
                                  )}
                                </div>
                                <div className="font-mono text-[10px] text-[#14120F]/60 truncate">
                                  {stop.regionLabel}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              {idx > 0 && (
                                <button
                                  type="button"
                                  onClick={() => handleMakePickup(idx)}
                                  title="Set as initial pickup point"
                                  className="hidden sm:inline-flex px-2 py-1 rounded bg-[#EFEAE0] hover:bg-[#1F4C4C] text-[#1F4C4C] hover:text-white font-mono text-[10px] font-bold uppercase transition-colors cursor-pointer mr-0.5"
                                >
                                  Pickup
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleMoveStop(idx, -1)}
                                disabled={idx === 0}
                                aria-label={`Move ${stop.shortName} earlier`}
                                className="p-1.5 rounded-lg bg-[#EFEAE0] hover:bg-[#B08D3F] text-[#14120F] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMoveStop(idx, 1)}
                                disabled={idx === stops.length - 1}
                                aria-label={`Move ${stop.shortName} later`}
                                className="p-1.5 rounded-lg bg-[#EFEAE0] hover:bg-[#B08D3F] text-[#14120F] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveStop(stop.uid)}
                                aria-label={`Remove ${stop.shortName}`}
                                className="p-1.5 rounded-lg bg-[#EFEAE0] hover:bg-red-100 text-[#14120F]/70 hover:text-red-700 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {hasNextOutboundLeg && (
                            <div className="ml-5 pl-3.5 border-l-2 border-dashed border-[#B08D3F]/60 py-0.5 flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#1F4C4C]">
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
                )}

                {isRoundTrip &&
                  stops.length >= 2 &&
                  effectiveSummary.legs[effectiveSummary.legs.length - 1]?.isReturnLeg && (
                    <div className="p-3 bg-[#1F4C4C]/10 border border-[#1F4C4C]/30 rounded-xl flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-[#1F4C4C]">
                      <span className="flex items-center gap-2 font-bold">
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Return to {stops[0].shortName}</span>
                      </span>
                      <span>
                        {effectiveSummary.legs[effectiveSummary.legs.length - 1].isReliable
                          ? `~${effectiveSummary.legs[effectiveSummary.legs.length - 1].distanceKm} km · ~${effectiveSummary.legs[effectiveSummary.legs.length - 1].durationLabel}`
                          : "Confirmed on WhatsApp"}
                      </span>
                    </div>
                  )}
              </div>
            </div>

            {/* RIGHT COLUMN (6 cols, sticky on desktop): Interactive Route Map */}
            <div
              id="route-map-panel"
              className="lg:col-span-6 lg:sticky lg:top-28 space-y-3"
            >
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <span className="font-mono text-[11px] text-[#1F4C4C] uppercase tracking-wider font-bold block">
                    LIVE ROUTE MAP · CLICK PINS OR SEARCH LEFT
                  </span>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-[#14120F]">
                    Visual Journey Preview
                  </h2>
                </div>
                <div className="flex items-center gap-2 font-mono text-xs text-[#1F4C4C] font-bold">
                  <span>{stops.length} {stops.length === 1 ? "Stop" : "Stops"}</span>
                  {summary.mappedLegCount > 0 && (
                    <span>
                      · ~{effectiveDistanceKm} km · ~{effectiveDurationLabel}
                      {hasLiveRoadMetrics ? " (Road)" : ""}
                    </span>
                  )}
                </div>
              </div>

              <TripMapCanvas
                stops={stops}
                isRoundTrip={isRoundTrip}
                summary={effectiveSummary}
                resetTrigger={resetCount}
                onAddDestination={handleAddDestination}
                onAddPlaceStop={handleAddPlaceStop}
                onRemoveStop={handleRemoveStop}
                onLiveMetricsChange={setLiveMetrics}
              />

              {/* Compact Quick Summary & Navigation Bar under Sticky Map */}
              <div className="liquid-glass-paper rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                <div className="text-[#14120F]/80 min-w-0 flex-1 truncate">
                  {stops.length === 0 ? (
                    <span className="text-[#14120F]/65">
                      Route preview ready — select your pickup or destinations
                    </span>
                  ) : (
                    <>
                      <span className="font-bold text-[#1F4C4C]">Route: </span>
                      <span>
                        {stops.map((s) => s.shortName).join(" → ")}
                        {isRoundTrip && stops.length > 1 ? ` → ${stops[0].shortName}` : ""}
                      </span>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href="#picker-panel"
                    className="lg:hidden px-2.5 py-1 rounded-full bg-[#EFEAE0] border border-[#DCD4C4] text-[#14120F] font-bold uppercase text-[10px]"
                  >
                    + Places ↑
                  </a>
                  <a
                    href="#schedule-section"
                    className="px-3 py-1 rounded-full bg-[#14120F] hover:bg-[#B08D3F] text-[#E0C068] hover:text-[#14120F] border border-[#B08D3F] font-bold uppercase text-[10px] transition-colors"
                  >
                    Next: Dates &amp; Ride ↓
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* STEP 04: Dates, Timing & Preferences (Full-Width Clean Card Below Split Studio) */}
          <div
            id="schedule-section"
            className="liquid-glass-paper rounded-2xl p-5 sm:p-6 space-y-5 scroll-mt-24"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-mono text-[11px] text-[#1F4C4C] uppercase tracking-wider font-bold block">
                  STEP 04 · DATES &amp; PREFERENCES
                </span>
                <h2 className="font-display text-2xl font-bold text-[#14120F]">
                  Schedule &amp; Travel Style
                </h2>
              </div>
              <span className="font-mono text-xs text-[#14120F]/65">
                All fields flexible — confirm exact timings on WhatsApp
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 space-y-4">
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
                      onChange={handleFromDateChange}
                      placeholder="Select departure"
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
                      placeholder="Select return"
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
              </div>

              <div className="lg:col-span-7 space-y-4">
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
                          className={`px-3 py-2 rounded-xl text-left font-body text-xs font-semibold transition-all cursor-pointer border ${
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
                  <div className="flex flex-wrap gap-1.5">
                    {PREFERENCE_TAGS.map((tag) => {
                      const active = selectedPrefs.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => togglePreference(tag)}
                          className={`px-2.5 py-1 rounded-full font-body text-[11px] font-medium transition-all cursor-pointer border inline-flex items-center gap-1 ${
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
                    placeholder="Share specific darshan times, hotel pickups, or flight numbers..."
                    className="w-full px-4 py-2.5 bg-[#F6F3EC] border border-[#DCD4C4] focus:border-[#B08D3F] rounded-lg text-sm font-body text-[#14120F] placeholder:text-stone-400 focus:outline-none resize-none"
                  />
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
                <span>STEP 05 · FIND YOUR PERFECT RIDE</span>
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
      <section className="py-14 sm:py-20 bg-[#EFEAE0]/60 relative overflow-hidden border-b border-[#DCD4C4]">
        <div aria-hidden="true" className="pointer-events-none absolute -top-24 left-1/4 w-96 h-96 rounded-full bg-[#B08D3F]/12 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 right-1/4 w-80 h-80 rounded-full bg-[#1F4C4C]/12 blur-3xl" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="liquid-glass-paper border-2 border-[#B08D3F]/75 rounded-2xl p-6 sm:p-8 lg:p-10 space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#DCD4C4]">
              <div>
                <span className="font-mono text-xs text-[#1F4C4C] uppercase tracking-wider font-bold block">
                  STEP 06 · ITINERARY MANIFEST
                </span>
                <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-[#14120F]">
                  Ready to Book Your Route
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <span className="px-4 py-1.5 rounded-full liquid-glass-dark text-[#E0C068] border-[#B08D3F]/75 font-mono text-xs font-bold uppercase tracking-wider">
                  {isRoundTrip ? "Round Trip" : "One-Way"} · {stops.length}{" "}
                  {stops.length === 1 ? "Stop" : "Stops"}
                </span>
                <button
                  type="button"
                  onClick={handleResetEverything}
                  className="px-3 py-1.5 rounded-full bg-[#F6F3EC] hover:bg-[#14120F] text-[#14120F] hover:text-[#E0C068] border border-[#DCD4C4] hover:border-[#B08D3F] font-mono text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              </div>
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
                      {liveMetrics?.source === "osrm" ? "Road Dist" : "Est. Dist"}
                    </div>
                    <div className="font-display text-xl sm:text-2xl font-bold text-[#1F4C4C]">
                      {summary.mappedLegCount > 0 ? `~${effectiveDistanceKm} km` : "Custom"}
                    </div>
                  </div>
                  <div className="p-3.5 bg-[#F6F3EC] border border-[#DCD4C4] rounded-xl">
                    <div className="font-mono text-[10px] text-[#14120F]/60 uppercase">
                      Drive Time
                    </div>
                    <div className="font-display text-xl sm:text-2xl font-bold text-[#14120F]">
                      {summary.mappedLegCount > 0 ? `~${effectiveDurationLabel}` : "TBA"}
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
                    <Flag className="w-4 h-4 text-[#1F4C4C] shrink-0 mt-1" />
                    <div>
                      <span className="font-semibold text-[#14120F]">Pickup From: </span>
                      <span className="text-[#14120F]/85">
                        {stops[0]?.name || "Not selected yet"}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <Route className="w-4 h-4 text-[#1F4C4C] shrink-0 mt-1" />
                    <div>
                      <span className="font-semibold text-[#14120F]">Route: </span>
                      <span className="text-[#14120F]/85">
                        {stops.length === 0
                          ? "No stops selected yet — pick places above or tap the map"
                          : stops.map((s) => s.shortName).join(" ➔ ")}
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

              {/* Right 5 Cols: Contact Info (Optional) & Dispatch Actions */}
              <div className="lg:col-span-5 bg-[#F6F3EC]/85 backdrop-blur-md border border-white/80 rounded-2xl p-5 sm:p-6 space-y-4 shadow-sm">
                <div className="space-y-1">
                  <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#1F4C4C]">
                    SEND DIRECTLY TO R RAMESH
                  </div>
                  <p className="font-body text-xs text-[#14120F]/75">
                    Name &amp; phone are completely optional — you can send your itinerary directly on WhatsApp right away.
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
