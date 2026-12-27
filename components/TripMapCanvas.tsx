"use client";

import dynamic from "next/dynamic";
import type { LiveRouteMetrics } from "./LeafletTripMap";
import type { ItineraryStop, ItinerarySummary, TripDestination } from "@/lib/trip-planner";

export type { LiveRouteMetrics };

interface TripMapCanvasProps {
  stops: ItineraryStop[];
  isRoundTrip: boolean;
  summary: ItinerarySummary;
  resetTrigger?: number;
  onAddDestination: (dest: TripDestination) => void;
  onAddPlaceStop: (stop: ItineraryStop) => void;
  onRemoveStop: (uid: string) => void;
  onLiveMetricsChange?: (metrics: LiveRouteMetrics | null) => void;
}

const LeafletTripMap = dynamic(() => import("./LeafletTripMap"), {
  ssr: false,
  loading: () => (
    <div className="bg-[#14120F] text-[#F6F3EC] border-2 border-[#B08D3F]/60 rounded-2xl overflow-hidden shadow-2xl">
      <div className="px-6 py-4 bg-[#181510] border-b border-[#383229] flex items-center justify-between">
        <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#E0C068]">
          Loading Interactive India Route Map...
        </span>
      </div>
      <div className="w-full h-[380px] sm:h-[440px] lg:h-[520px] bg-[#1C1914] animate-pulse flex items-center justify-center font-mono text-xs text-[#F6F3EC]/50">
        Initializing interactive road &amp; satellite map...
      </div>
    </div>
  ),
});

export default function TripMapCanvas(props: TripMapCanvasProps) {
  return <LeafletTripMap {...props} />;
}

