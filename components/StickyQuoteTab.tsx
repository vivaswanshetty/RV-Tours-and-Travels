"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Compass } from "lucide-react";
import { saveTripBookingDraft } from "@/lib/trip-planner";
import { mapFleetIdToFormSelectValue } from "@/lib/vehicle-recommender";

export interface TripModalOpenDetail {
  interest?: string;
  destination?: string;
  vehicle?: string;
  members?: string;
  tripDays?: string;
  fromDate?: string;
  toDate?: string;
  pickupTime?: string;
  notes?: string;
}

export function openTripBookingModal(detail?: TripModalOpenDetail) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("open-trip-modal", { detail }));
  }
}

function normalizeVehicleForContactForm(raw?: string): string {
  if (!raw) return "";
  const lower = raw.toLowerCase();
  if (lower.includes("sedan") || lower.includes("etios") || lower.includes("dzire")) {
    return mapFleetIdToFormSelectValue("sedan");
  }
  if (lower.includes("suv") || lower.includes("muv") || lower.includes("innova") || lower.includes("ertiga")) {
    return mapFleetIdToFormSelectValue("suv");
  }
  if (lower.includes("tempo") || lower.includes("traveller") || lower.includes("12")) {
    return mapFleetIdToFormSelectValue("tempo-traveller");
  }
  return "Advise me based on group";
}

function normalizeServiceTypeForContactForm(raw?: string): string {
  if (!raw) return "Custom Tour Package";
  const lower = raw.toLowerCase();
  if (lower.includes("airport")) return "Airport Drop / Pickup";
  if (lower.includes("temple") || lower.includes("kshetra") || lower.includes("pilgrim")) {
    return "Temple Circuit / Pilgrimage Package";
  }
  if (lower.includes("local") || lower.includes("udupi") || lower.includes("manipal")) {
    return "Local Udupi & Manipal Sightseeing";
  }
  if (
    lower.includes("karnataka") ||
    lower.includes("outstation") ||
    lower.includes("goa") ||
    lower.includes("kerala") ||
    lower.includes("mysuru") ||
    lower.includes("coorg")
  ) {
    return "All-Karnataka Outstation Trip";
  }
  return "Custom Tour Package";
}

export default function StickyQuoteTab() {
  const router = useRouter();

  // Route legacy trigger callers cleanly to /plan-trip (or prefilled /contact enquiry when specific item clicked)
  useEffect(() => {
    const handleTripRedirect = (e: Event) => {
      const detail = (e as CustomEvent<TripModalOpenDetail | undefined>).detail;
      const hasPrefillContext = Boolean(
        detail &&
          (detail.destination ||
            detail.vehicle ||
            detail.interest ||
            detail.notes ||
            detail.members)
      );

      if (hasPrefillContext && detail) {
        saveTripBookingDraft({
          source: "trip-planner",
          serviceType: normalizeServiceTypeForContactForm(detail.interest),
          vehicleType: normalizeVehicleForContactForm(detail.vehicle),
          members: detail.members,
          tripDays: detail.tripDays,
          destination: detail.destination || "",
          fromDate: detail.fromDate || "",
          toDate: detail.toDate || "",
          pickupTime: detail.pickupTime || "",
          message: detail.notes || "",
          createdAtMs: Date.now(),
        });
        router.push("/contact?prefill=1#contact-enquiry-form");
        return;
      }

      router.push("/plan-trip");
    };

    window.addEventListener("open-trip-modal", handleTripRedirect);
    return () => window.removeEventListener("open-trip-modal", handleTripRedirect);
  }, [router]);

  return (
    <div className="print:hidden">
      {/* Desktop Right Edge Floating Pill -> Redirects to /plan-trip */}
      <Link
        href="/plan-trip"
        aria-label="Open Plan Your Own Trip Studio"
        className="hidden md:flex fixed right-3 top-1/2 -translate-y-1/2 z-40 group cursor-pointer flex-col items-center gap-3 px-3 py-4 rounded-2xl border-2 border-[#FFF0B8]/80 bg-gradient-to-b from-[#E8C567]/95 via-[#D1A83E]/95 to-[#B58927]/95 backdrop-blur-xl text-[#14120F] shadow-[0_14px_34px_rgba(0,0,0,0.45),0_0_24px_rgba(224,192,104,0.38),inset_0_1.5px_0_rgba(255,255,255,0.65)] hover:-translate-x-1 hover:from-[#F6DA84] hover:to-[#CBA038] hover:shadow-[0_16px_40px_rgba(0,0,0,0.55),0_0_32px_rgba(255,235,165,0.55)] transition-all duration-300"
      >
        <div className="w-7 h-7 rounded-full bg-[#14120F] border border-[#FFF0B8]/70 flex items-center justify-center text-[#E8C567] group-hover:rotate-45 transition-transform duration-300 shadow-sm shrink-0">
          <Compass className="w-4 h-4" />
        </div>

        <span
          className="font-body text-xs font-extrabold tracking-[0.2em] text-[#14120F] uppercase select-none whitespace-nowrap"
          style={{ writingMode: "vertical-rl" }}
        >
          PLAN MY TRIP
        </span>

        <span className="relative flex h-2.5 w-2.5 shrink-0">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#1F4C4C] opacity-75" />
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#1F4C4C] ring-2 ring-[#FFF4D2]" />
        </span>
      </Link>

      {/* Mobile Bottom-Left High-Visibility Pill -> Redirects to /plan-trip */}
      <Link
        href="/plan-trip"
        aria-label="Open Plan Your Own Trip Studio"
        className="md:hidden fixed bottom-6 left-4 z-40 group cursor-pointer flex items-center gap-2.5 px-4 py-3 rounded-full border-2 border-[#FFF0B8]/80 bg-gradient-to-r from-[#E8C567]/95 via-[#D1A83E]/95 to-[#B58927]/95 backdrop-blur-xl text-[#14120F] shadow-[0_12px_28px_rgba(0,0,0,0.45),0_0_20px_rgba(224,192,104,0.35),inset_0_1px_0_rgba(255,255,255,0.65)] active:scale-95 transition-all"
      >
        <div className="w-6 h-6 rounded-full bg-[#14120F] border border-[#FFF0B8]/70 flex items-center justify-center text-[#E8C567] shrink-0">
          <Compass className="w-3.5 h-3.5" />
        </div>
        <span className="font-body text-xs font-extrabold tracking-wider text-[#14120F] uppercase whitespace-nowrap">
          Plan My Trip
        </span>
        <span className="relative flex h-2 w-2 shrink-0">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#1F4C4C] opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-[#1F4C4C] ring-1 ring-[#FFF4D2]" />
        </span>
      </Link>
    </div>
  );
}
