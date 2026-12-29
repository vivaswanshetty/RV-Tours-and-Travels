"use client";

import React, { useState, useMemo } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import {
  Users,
  Briefcase,
  Minus,
  Plus,
  Award,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Compass,
  ShieldCheck,
  Car,
} from "lucide-react";
import {
  LUGGAGE_SIZE_SPECS,
  recommendVehicle,
  mapFleetIdToFormSelectValue,
  mapMembersToFormSelectValue,
  mapMembersToModalSelectValue,
  type FleetVehicleId,
  type LuggageSizeId,
  type VehicleEvaluation,
} from "@/lib/vehicle-recommender";
import { BUSINESS_INFO } from "@/lib/constants";
import { saveTripBookingDraft } from "@/lib/trip-planner";
import WhatsAppIcon from "./WhatsAppIcon";

export interface VehicleRecommenderProps {
  mode?: "standalone" | "embedded";
  passengers?: number;
  luggageCount?: number;
  luggageSize?: LuggageSizeId;
  hasGhatTerrain?: boolean;
  selectedVehicleId?: FleetVehicleId | null;
  onPassengersChange?: (val: number) => void;
  onLuggageCountChange?: (val: number) => void;
  onLuggageSizeChange?: (val: number extends never ? never : LuggageSizeId) => void;
  onSelectVehicle?: (evaluation: VehicleEvaluation, isRecommended: boolean) => void;
}

const PASSENGER_PRESETS = [
  { label: "1–2", value: 2 },
  { label: "3–4", value: 4 },
  { label: "5–7", value: 6 },
  { label: "8–12", value: 10 },
  { label: "13–20", value: 16 },
  { label: "21+", value: 24 },
];

export default function VehicleRecommender({
  mode = "standalone",
  passengers: controlledPassengers,
  luggageCount: controlledLuggageCount,
  luggageSize: controlledLuggageSize,
  hasGhatTerrain = false,
  selectedVehicleId,
  onPassengersChange,
  onLuggageCountChange,
  onLuggageSizeChange,
  onSelectVehicle,
}: VehicleRecommenderProps) {
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();

  const [internalPassengers, setInternalPassengers] = useState(3);
  const [internalLuggageCount, setInternalLuggageCount] = useState(2);
  const [internalLuggageSize, setInternalLuggageSize] = useState<LuggageSizeId>("medium");
  const [chosenOverrideId, setChosenOverrideId] = useState<FleetVehicleId | null>(null);

  const passengers = controlledPassengers ?? internalPassengers;
  const luggageCount = controlledLuggageCount ?? internalLuggageCount;
  const luggageSize = controlledLuggageSize ?? internalLuggageSize;

  const setPassengers = (next: number) => {
    const clamped = Math.max(1, Math.min(60, next));
    if (onPassengersChange) onPassengersChange(clamped);
    else setInternalPassengers(clamped);
    setChosenOverrideId(null);
  };

  const setLuggageCount = (next: number) => {
    const clamped = Math.max(0, Math.min(60, next));
    if (onLuggageCountChange) onLuggageCountChange(clamped);
    else setInternalLuggageCount(clamped);
    setChosenOverrideId(null);
  };

  const setLuggageSize = (next: LuggageSizeId) => {
    if (onLuggageSizeChange) onLuggageSizeChange(next);
    else setInternalLuggageSize(next);
    setChosenOverrideId(null);
  };

  const result = useMemo(
    () =>
      recommendVehicle({
        passengers,
        luggageCount,
        luggageSize,
        hasGhatTerrain,
      }),
    [passengers, luggageCount, luggageSize, hasGhatTerrain]
  );

  const activeEvalId =
    selectedVehicleId ?? chosenOverrideId ?? result.primary.vehicle.id;

  const activeEval =
    result.allEvaluations.find((e) => e.vehicle.id === activeEvalId) ??
    result.primary;

  const isRecommendedSelected =
    activeEval.vehicle.id === result.primary.vehicle.id;

  const activeHeadlineName =
    result.isExceptionalCase &&
    result.convoySuggestion &&
    activeEval.vehicle.id === result.primary.vehicle.id
      ? result.convoySuggestion
      : activeEval.vehicle.name;

  const handleChooseVehicle = (ev: VehicleEvaluation) => {
    setChosenOverrideId(ev.vehicle.id);
    if (onSelectVehicle) {
      onSelectVehicle(ev, ev.vehicle.id === result.primary.vehicle.id);
    }
  };

  const buildRideNotes = () => {
    const parts = [
      `Recommended Ride Finder Match: ${activeHeadlineName} (${activeEval.variantLabel})`,
      `Party Size: ${passengers} ${passengers === 1 ? "Passenger" : "Passengers"}`,
      `Luggage: ${result.luggageSummaryLabel}`,
    ];
    if (activeEval.requiresRoofCarrier) {
      parts.push("Roof luggage carrier requested for full-capacity seating.");
    }
    if (result.isExceptionalCase && result.convoySuggestion) {
      parts.push(`Fleet Split Plan: ${result.convoySuggestion}`);
    }
    return parts.join(" | ");
  };

  const handleBookModal = () => {
    const vehicleLabel =
      result.isExceptionalCase && result.convoySuggestion
        ? result.convoySuggestion
        : `${activeEval.vehicle.name} (${activeEval.variantLabel})`;
    const bagText =
      luggageCount === 0 ? "Handbags only" : `${luggageCount} x ${luggageSize} bags`;

    const lines = [
      "Hello Ramesh, I used Find Your Perfect Ride on RV Tours & Travels and would like to book:",
      "",
      `• *Recommended Vehicle:* ${vehicleLabel}`,
      `• *Passengers:* ${passengers} ${passengers === 1 ? "Member" : "Members"}`,
      `• *Luggage:* ${bagText} (${result.luggageSummaryLabel})`,
      `• *Summary:* ${activeEval.reason}`,
      "",
      "Please share availability and pricing estimate for my dates.",
    ];

    const url = `https://wa.me/${BUSINESS_INFO.whatsappNumber}?text=${encodeURIComponent(
      lines.join("\n")
    )}`;
    const win = window.open(url, "_blank", "noopener,noreferrer");
    if (!win) window.location.href = url;
  };

  const handlePrefillContact = () => {
    saveTripBookingDraft({
      source: "ride-finder",
      vehicleType:
        result.isExceptionalCase && result.convoySuggestion
          ? "Advise me based on group"
          : mapFleetIdToFormSelectValue(activeEval.vehicle.id),
      vehicleId: activeEval.vehicle.id,
      members: mapMembersToFormSelectValue(passengers),
      membersModal: mapMembersToModalSelectValue(passengers),
      passengerCount: passengers,
      message: buildRideNotes(),
      createdAtMs: Date.now(),
    });
    router.push("/contact?prefill=1#contact-enquiry-form");
  };

  const handleGoToTripPlanner = () => {
    saveTripBookingDraft({
      source: "ride-finder",
      vehicleId: activeEval.vehicle.id,
      passengerCount: passengers,
      message: result.luggageSummaryLabel,
      createdAtMs: Date.now(),
    });
    router.push(`/plan-trip?pax=${passengers}&bags=${luggageCount}&size=${luggageSize}`);
  };

  const isEmbedded = mode === "embedded";

  return (
    <div
      id={isEmbedded ? undefined : "find-your-ride"}
      className={
        isEmbedded
          ? "space-y-6"
          : "py-16 sm:py-20 bg-[#F6F3EC] text-[#14120F] relative overflow-hidden border-b border-[#DCD4C4]"
      }
    >
      {!isEmbedded && (
        <>
          <div aria-hidden="true" className="pointer-events-none absolute -top-24 right-1/4 w-96 h-96 rounded-full bg-[#B08D3F]/10 blur-3xl" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 left-1/5 w-80 h-80 rounded-full bg-[#1F4C4C]/10 blur-3xl" />
        </>
      )}
      <div className={isEmbedded ? "" : "max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10"}>
        {!isEmbedded && (
          <div className="max-w-3xl mb-10 sm:mb-12 space-y-3">
            <div className="inline-flex items-center gap-2 font-body text-xs font-semibold uppercase tracking-wider text-[#1F4C4C]">
              <Car className="w-4 h-4 text-[#B08D3F]" />
              <span>SMART FLEET MATCHMAKER</span>
            </div>
            <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#14120F]">
              Find Your Perfect Ride
            </h2>
            <p className="font-body text-base sm:text-lg text-[#14120F]/80 leading-relaxed font-light">
              Tell us how many guests are traveling and what luggage you are bringing — we instantly calculate cabin comfort, boot space, and recommend the ideal vehicle.
            </p>
          </div>
        )}

        {/* Full 12-column responsive layout in both standalone and full-width embedded modes */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Panel: Interactive Controls (5 cols) */}
          <div className="lg:col-span-5 liquid-glass-paper rounded-2xl p-5 sm:p-6 space-y-6">
            {/* 1. Passengers Stepper + Quick Presets */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <span className="font-mono text-[11px] text-[#1F4C4C] uppercase tracking-wider font-bold block">
                    PASSENGERS
                  </span>
                  <h3 className="font-display text-lg font-bold text-[#14120F] flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#B08D3F]" />
                    <span>How many travelers?</span>
                  </h3>
                </div>

                <div className="flex items-center gap-1.5 bg-[#F6F3EC] border border-[#DCD4C4] rounded-xl p-1">
                  <button
                    type="button"
                    onClick={() => setPassengers(passengers - 1)}
                    disabled={passengers <= 1}
                    aria-label="Decrease passengers"
                    className="w-10 h-10 rounded-lg bg-[#EFEAE0] hover:bg-[#B08D3F] text-[#14120F] disabled:opacity-35 disabled:pointer-events-none flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span
                    className="w-12 text-center font-mono text-lg font-bold text-[#14120F]"
                    aria-live="polite"
                  >
                    {passengers}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPassengers(passengers + 1)}
                    disabled={passengers >= 60}
                    aria-label="Increase passengers"
                    className="w-10 h-10 rounded-lg bg-[#EFEAE0] hover:bg-[#B08D3F] text-[#14120F] disabled:opacity-35 disabled:pointer-events-none flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {PASSENGER_PRESETS.map((preset) => {
                  const isActive =
                    (preset.label === "1–2" && passengers <= 2) ||
                    (preset.label === "3–4" && passengers >= 3 && passengers <= 4) ||
                    (preset.label === "5–7" && passengers >= 5 && passengers <= 7) ||
                    (preset.label === "8–12" && passengers >= 8 && passengers <= 12) ||
                    (preset.label === "13–20" && passengers >= 13 && passengers <= 20) ||
                    (preset.label === "21+" && passengers >= 21);

                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setPassengers(preset.value)}
                      className={`px-3 py-1.5 rounded-lg font-mono text-xs font-semibold transition-all cursor-pointer border ${
                        isActive
                          ? "bg-[#14120F] text-[#E0C068] border-[#B08D3F] shadow-sm"
                          : "bg-[#F6F3EC] text-[#14120F]/80 border-[#DCD4C4] hover:border-[#B08D3F]"
                      }`}
                    >
                      {preset.label} Pax
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-[#DCD4C4]" />

            {/* 2. Luggage Quantity */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <span className="font-mono text-[11px] text-[#1F4C4C] uppercase tracking-wider font-bold block">
                    LUGGAGE QUANTITY
                  </span>
                  <h3 className="font-display text-lg font-bold text-[#14120F] flex items-center gap-2">
                    <Briefcase className="w-4 h-4 text-[#B08D3F]" />
                    <span>Number of bags / suitcases</span>
                  </h3>
                </div>

                <div className="flex items-center gap-1.5 bg-[#F6F3EC] border border-[#DCD4C4] rounded-xl p-1">
                  <button
                    type="button"
                    onClick={() => setLuggageCount(luggageCount - 1)}
                    disabled={luggageCount <= 0}
                    aria-label="Decrease luggage quantity"
                    className="w-10 h-10 rounded-lg bg-[#EFEAE0] hover:bg-[#B08D3F] text-[#14120F] disabled:opacity-35 disabled:pointer-events-none flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-12 text-center font-mono text-lg font-bold text-[#14120F]">
                    {luggageCount}
                  </span>
                  <button
                    type="button"
                    onClick={() => setLuggageCount(luggageCount + 1)}
                    disabled={luggageCount >= 60}
                    aria-label="Increase luggage quantity"
                    className="w-10 h-10 rounded-lg bg-[#EFEAE0] hover:bg-[#B08D3F] text-[#14120F] disabled:opacity-35 disabled:pointer-events-none flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[0, 2, 4, 6, 10].map((qty) => (
                  <button
                    key={qty}
                    type="button"
                    onClick={() => setLuggageCount(qty)}
                    className={`px-3 py-1.5 rounded-lg font-mono text-xs font-semibold transition-all cursor-pointer border ${
                      luggageCount === qty
                        ? "bg-[#14120F] text-[#E0C068] border-[#B08D3F] shadow-sm"
                        : "bg-[#F6F3EC] text-[#14120F]/80 border-[#DCD4C4] hover:border-[#B08D3F]"
                    }`}
                  >
                    {qty === 0 ? "No Bags" : `${qty} Bags`}
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-[#DCD4C4]" />

            {/* 3. Luggage Size Selector */}
            <div className="space-y-3">
              <div>
                <span className="font-mono text-[11px] text-[#1F4C4C] uppercase tracking-wider font-bold block">
                  LUGGAGE SIZE
                </span>
                <h3 className="font-display text-lg font-bold text-[#14120F]">
                  Primary bag size
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(Object.keys(LUGGAGE_SIZE_SPECS) as LuggageSizeId[]).map((sizeKey) => {
                  const spec = LUGGAGE_SIZE_SPECS[sizeKey];
                  const active = luggageSize === sizeKey;
                  return (
                    <button
                      key={sizeKey}
                      type="button"
                      disabled={luggageCount === 0}
                      onClick={() => setLuggageSize(sizeKey)}
                      className={`p-3 rounded-xl text-left border transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                        active
                          ? "bg-[#14120F] text-[#F6F3EC] border-[#B08D3F] shadow-md"
                          : "bg-[#F6F3EC] text-[#14120F] border-[#DCD4C4] hover:border-[#B08D3F]"
                      }`}
                    >
                      <div
                        className={`font-display text-sm font-bold ${
                          active ? "text-[#E0C068]" : "text-[#14120F]"
                        }`}
                      >
                        {spec.shortLabel}
                      </div>
                      <div
                        className={`font-body text-[11px] mt-0.5 leading-snug ${
                          active ? "text-[#F6F3EC]/75" : "text-[#14120F]/65"
                        }`}
                      >
                        {spec.examples}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Panel: Recommendation Output (7 cols) */}
          <div className="lg:col-span-7 space-y-5" aria-live="polite">
            {/* Exceptional Case / Roof Carrier Banner */}
            {result.isExceptionalCase && result.exceptionalTitle && (
              <div className="p-4 sm:p-5 liquid-glass-dark text-[#F6F3EC] border-[#B08D3F]/75 rounded-2xl flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-[#E0C068] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-display text-base font-bold text-[#E0C068]">
                    {result.exceptionalTitle}
                  </div>
                  <p className="font-body text-xs sm:text-sm text-[#F6F3EC]/85 leading-relaxed">
                    {result.exceptionalDetail}
                  </p>
                </div>
              </div>
            )}

            {/* Primary / Selected Recommendation Card */}
            <AnimatePresence mode="wait">
              <motion.div
                key={`${activeEval.vehicle.id}-${result.isExceptionalCase}`}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: "easeOut" }}
                className="liquid-glass-dark text-[#F6F3EC] border-2 border-[#B08D3F]/80 rounded-2xl overflow-hidden"
              >
                <div className="grid grid-cols-1 md:grid-cols-12">
                  {/* Vehicle Photo Stage (Full 16:9 Uncropped View) */}
                  <div className="md:col-span-6 min-w-0 bg-[#0D0B09]/95 border-b md:border-b-0 md:border-r border-[#383229]/80 flex flex-col justify-between p-3 sm:p-4">
                    <div className="flex items-center justify-between gap-2 pb-2">
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full liquid-glass-pill text-[11px] font-mono font-bold text-[#E0C068] uppercase tracking-wider">
                        <Award className="w-3.5 h-3.5 text-[#C9A227]" />
                        <span>
                          {isRecommendedSelected ? "SMART BEST MATCH" : "SELECTED RIDE"}
                        </span>
                      </div>
                      <span className="font-mono text-[10px] text-[#F6F3EC]/55 uppercase">
                        AC · Sanitized
                      </span>
                    </div>

                    <div className="relative aspect-[16/9] w-full my-auto rounded-xl overflow-hidden bg-[#0D0B09]">
                      <Image
                        src={activeEval.vehicle.imageSrc}
                        alt={activeEval.vehicle.imageAlt}
                        fill
                        sizes="(max-width: 768px) 100vw, 45vw"
                        className="object-contain"
                      />
                    </div>
                  </div>

                  {/* Match Breakdown */}
                  <div className="md:col-span-6 min-w-0 p-5 sm:p-6 flex flex-col justify-between space-y-5">
                    <div className="space-y-3.5">
                      <div>
                        <div className="font-mono text-[11px] text-[#C9A227] uppercase tracking-wider font-semibold">
                          {activeEval.variantLabel}
                        </div>
                        <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#F6F3EC] mt-0.5">
                          {activeHeadlineName}
                        </h3>
                      </div>

                      {/* Why It Fits */}
                      <div className="p-3.5 bg-[#1C1914] border-l-2 border-[#B08D3F] rounded-r-lg">
                        <div className="font-mono text-[10px] text-[#E0C068] uppercase tracking-wider font-bold mb-1">
                          WHY THIS FITS YOUR TRIP
                        </div>
                        <p className="font-body text-xs sm:text-sm text-[#F6F3EC]/90 leading-relaxed">
                          {activeEval.reason}
                        </p>
                      </div>

                      {/* Utilization Bars */}
                      {!result.isExceptionalCase && (
                        <div className="grid grid-cols-2 gap-4 pt-1">
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between font-mono text-[11px] text-[#F6F3EC]/80">
                              <span>Cabin Seating</span>
                              <span className="text-[#E0C068] font-bold">
                                {passengers}/{activeEval.vehicle.maxPassengers}
                              </span>
                            </div>
                            <div className="h-2 rounded-full bg-[#2E2922] overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${
                                  activeEval.passengerUtilizationPct > 88
                                    ? "bg-[#C9A227]"
                                    : "bg-[#2E6B6B]"
                                }`}
                                style={{ width: `${activeEval.passengerUtilizationPct}%` }}
                              />
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between font-mono text-[11px] text-[#F6F3EC]/80">
                              <span>Boot / Cargo</span>
                              <span className="text-[#E0C068] font-bold">
                                {luggageCount === 0
                                  ? "Light"
                                  : `${activeEval.luggageUtilizationPct}%`}
                              </span>
                            </div>
                            <div className="h-2 rounded-full bg-[#2E2922] overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${
                                  activeEval.luggageUtilizationPct > 85
                                    ? "bg-[#C9A227]"
                                    : "bg-[#2E6B6B]"
                                }`}
                                style={{
                                  width: `${Math.max(
                                    luggageCount === 0 ? 8 : activeEval.luggageUtilizationPct,
                                    8
                                  )}%`,
                                }}
                              />
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Highlights */}
                      <ul className="space-y-1.5 pt-1">
                        {activeEval.vehicle.highlights.map((item) => (
                          <li
                            key={item}
                            className="flex items-center gap-2 font-body text-xs text-[#F6F3EC]/85"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#2E6B6B] shrink-0" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Action Buttons in Standalone Mode */}
                    {!isEmbedded && (
                      <div className="pt-4 border-t border-[#383229] flex flex-wrap gap-2.5">
                        <button
                          type="button"
                          onClick={handleBookModal}
                          className="flex-1 min-w-[185px] min-h-[44px] py-2.5 px-4 rounded-lg bg-[#181510] hover:bg-[#B08D3F] text-[#E0C068] hover:text-[#14120F] border-2 border-[#B08D3F] hover:border-[#E0C068] font-body text-xs font-bold uppercase tracking-wide flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-md text-center"
                        >
                          <WhatsAppIcon className="w-4 h-4 shrink-0" withOriginalColor />
                          <span>Book Recommended Ride</span>
                        </button>

                        <button
                          type="button"
                          onClick={handlePrefillContact}
                          className="flex-1 min-w-[135px] min-h-[44px] py-2.5 px-4 rounded-lg bg-[#1C1914] hover:bg-[#23201A] border border-[#383229] hover:border-[#B08D3F] text-[#F6F3EC] hover:text-[#E0C068] font-body text-xs font-bold uppercase tracking-wide flex items-center justify-center gap-1.5 transition-colors cursor-pointer text-center"
                        >
                          <span>Enquiry Form</span>
                          <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {!isEmbedded && (
                  <div className="px-5 sm:px-6 py-3.5 bg-[#181510] border-t border-[#383229] flex flex-wrap items-center justify-between gap-3 text-xs font-body text-[#F6F3EC]/75">
                    <span className="flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#C9A227] shrink-0" />
                      <span>All vehicles include chauffeur, full AC &amp; zero surge pricing.</span>
                    </span>
                    <button
                      type="button"
                      onClick={handleGoToTripPlanner}
                      className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-[#E0C068] hover:text-white uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Compass className="w-3.5 h-3.5 shrink-0" />
                      <span>Plan Multi-Stop Trip</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>

            {/* Alternatives & Other Fleet Options */}
            {(result.alternatives.length > 0 || !isRecommendedSelected) && (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs text-[#1F4C4C] uppercase tracking-wider font-bold">
                    ALTERNATIVE OPTIONS &amp; UPGRADES
                  </span>
                  {!isRecommendedSelected && (
                    <button
                      type="button"
                      onClick={() => handleChooseVehicle(result.primary)}
                      className="font-mono text-[11px] font-bold text-[#B08D3F] hover:underline uppercase cursor-pointer"
                    >
                      Reset to Smart Match ({result.primary.vehicle.name})
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {result.allEvaluations
                    .filter((ev) => ev.vehicle.id !== activeEval.vehicle.id)
                    .map((ev) => (
                      <div
                        key={ev.vehicle.id}
                        className={`p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
                          ev.fits
                            ? "liquid-glass-paper hover:border-[#B08D3F]"
                            : "liquid-glass-paper opacity-75"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-1.5">
                              <Car className="w-3.5 h-3.5 text-[#1F4C4C] shrink-0" />
                              <span className="font-display text-base font-bold text-[#14120F]">
                                {ev.vehicle.name}
                              </span>
                            </div>
                            <div className="font-mono text-[11px] text-[#14120F]/60">
                              {ev.variantLabel}
                            </div>
                          </div>

                          <span
                            className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold uppercase shrink-0 ${
                              !ev.fits
                                ? "bg-stone-200 text-stone-600"
                                : ev.vehicle.id === result.primary.vehicle.id
                                ? "bg-[#14120F] text-[#E0C068]"
                                : "bg-[#1F4C4C]/10 text-[#1F4C4C]"
                            }`}
                          >
                            {!ev.fits
                              ? "Too Small"
                              : ev.vehicle.id === result.primary.vehicle.id
                              ? "Smart Match"
                              : ev.requiresRoofCarrier
                              ? "Roof Carrier"
                              : "Fits"}
                          </span>
                        </div>

                        <p className="font-body text-xs text-[#14120F]/80 leading-relaxed">
                          {ev.tradeoffNote || ev.reason}
                        </p>

                        {ev.fits && (
                          <button
                            type="button"
                            onClick={() => handleChooseVehicle(ev)}
                            className="w-full py-2.5 px-3 rounded-lg bg-[#F6F3EC] hover:bg-[#14120F] text-[#14120F] hover:text-[#E0C068] border border-[#DCD4C4] hover:border-[#B08D3F] font-body text-xs font-bold uppercase tracking-wide transition-colors cursor-pointer"
                          >
                            Select {ev.vehicle.name}
                          </button>
                        )}
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

