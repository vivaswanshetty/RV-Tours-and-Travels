"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import { motion, useReducedMotion } from "motion/react";
import {
  MapPin,
  ExternalLink,
  Plus,
  Trash2,
  Compass,
  RotateCcw,
} from "lucide-react";
import {
  TRIP_DESTINATIONS,
  buildGoogleMapsRouteUrl,
  type ItineraryStop,
  type ItinerarySummary,
  type TripDestination,
} from "@/lib/trip-planner";

interface TripMapCanvasProps {
  stops: ItineraryStop[];
  isRoundTrip: boolean;
  summary: ItinerarySummary;
  onAddDestination: (dest: TripDestination) => void;
  onRemoveStop: (uid: string) => void;
}

const SVG_W = 640;
const SVG_H = 440;

// Real Arabian Sea coastline lat/lng points (north to south)
const COASTLINE_GEO: [number, number][] = [
  [15.8, 73.62],
  [15.5, 73.79],
  [15.15, 73.94],
  [14.82, 74.12],
  [14.55, 74.30],
  [14.28, 74.43],
  [14.09, 74.47],
  [13.86, 74.60],
  [13.63, 74.67],
  [13.35, 74.69],
  [13.14, 74.75],
  [12.87, 74.82],
  [12.5, 74.98],
  [12.05, 75.20],
];

// Approximate Western Ghats ridge crest line (north to south)
const GHATS_RIDGE_GEO: [number, number][] = [
  [15.5, 74.32],
  [14.9, 74.55],
  [14.3, 74.72],
  [13.9, 74.95],
  [13.45, 75.22],
  [13.1, 75.45],
  [12.68, 75.65],
  [12.25, 75.85],
];

export default function TripMapCanvas({
  stops,
  isRoundTrip,
  summary,
  onAddDestination,
  onRemoveStop,
}: TripMapCanvasProps) {
  const shouldReduceMotion = useReducedMotion();
  const [manualViewMode, setManualViewMode] = useState<"auto" | "coastal" | "karnataka">("auto");
  const [inspectedStopUid, setInspectedStopUid] = useState<string | null>(null);

  const hasWideEasternStop = useMemo(
    () => stops.some((s) => typeof s.lng === "number" && s.lng > 76.0),
    [stops]
  );

  const activeView =
    manualViewMode === "auto"
      ? hasWideEasternStop
        ? "karnataka"
        : "coastal"
      : manualViewMode;

  const bounds = useMemo(
    () =>
      activeView === "coastal"
        ? { minLat: 12.22, maxLat: 15.55, minLng: 73.78, maxLng: 76.08 }
        : { minLat: 12.08, maxLat: 15.65, minLng: 73.72, maxLng: 77.95 },
    [activeView]
  );

  const project = useMemo(() => {
    const padX = 52;
    const padY = 44;
    const drawW = SVG_W - padX * 2;
    const drawH = SVG_H - padY * 2;
    return (lat: number, lng: number) => {
      const x =
        padX + ((lng - bounds.minLng) / (bounds.maxLng - bounds.minLng)) * drawW;
      const y =
        padY + ((bounds.maxLat - lat) / (bounds.maxLat - bounds.minLat)) * drawH;
      return { x, y };
    };
  }, [bounds]);

  const seaPolygonPoints = useMemo(() => {
    const pts = COASTLINE_GEO.map(([lat, lng]) => {
      const p = project(lat, lng);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    });
    return [`0,0`, ...pts, `0,${SVG_H}`].join(" ");
  }, [project]);

  const coastlinePath = useMemo(() => {
    return COASTLINE_GEO.map(([lat, lng], idx) => {
      const p = project(lat, lng);
      return `${idx === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
    }).join(" ");
  }, [project]);

  const ghatsPath = useMemo(() => {
    return GHATS_RIDGE_GEO.map(([lat, lng], idx) => {
      const p = project(lat, lng);
      return `${idx === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
    }).join(" ");
  }, [project]);

  const mappedStops = useMemo(
    () =>
      stops
        .map((stop, index) => ({ stop, orderNumber: index + 1 }))
        .filter(
          (item) =>
            typeof item.stop.lat === "number" && typeof item.stop.lng === "number"
        ),
    [stops]
  );

  // Build smooth curved SVG path segments between consecutive mapped stops
  const outboundSegments = useMemo(() => {
    const segs: { d: string; midX: number; midY: number; key: string }[] = [];
    for (let i = 0; i < mappedStops.length - 1; i++) {
      const a = project(mappedStops[i].stop.lat!, mappedStops[i].stop.lng!);
      const b = project(mappedStops[i + 1].stop.lat!, mappedStops[i + 1].stop.lng!);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const cx = (a.x + b.x) / 2 - dy * 0.14;
      const cy = (a.y + b.y) / 2 + dx * 0.14;
      segs.push({
        key: `${mappedStops[i].stop.uid}-${mappedStops[i + 1].stop.uid}`,
        d: `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`,
        midX: 0.25 * a.x + 0.5 * cx + 0.25 * b.x,
        midY: 0.25 * a.y + 0.5 * cy + 0.25 * b.y,
      });
    }
    return segs;
  }, [mappedStops, project]);

  const returnSegment = useMemo(() => {
    if (!isRoundTrip || mappedStops.length < 2) return null;
    const last = mappedStops[mappedStops.length - 1].stop;
    const first = mappedStops[0].stop;
    const a = project(last.lat!, last.lng!);
    const b = project(first.lat!, first.lng!);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const cx = (a.x + b.x) / 2 + dy * 0.22;
    const cy = (a.y + b.y) / 2 - dx * 0.22;
    return `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
  }, [isRoundTrip, mappedStops, project]);

  const selectedIds = useMemo(
    () => new Set(stops.map((s) => s.destinationId).filter(Boolean)),
    [stops]
  );

  const inspectedStop =
    stops.find((s) => s.uid === inspectedStopUid) ??
    stops[stops.length - 1] ??
    null;

  const googleMapsUrl = buildGoogleMapsRouteUrl(stops, isRoundTrip);

  return (
    <div className="bg-[#14120F] text-[#F6F3EC] border border-[#383229] rounded-2xl overflow-hidden shadow-xl">
      {/* Map Header Bar */}
      <div className="px-4 sm:px-5 py-3.5 bg-[#181510] border-b border-[#383229] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Compass className="w-4 h-4 text-[#C9A227]" />
          <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#E0C068]">
            Interactive Route Map
          </span>
        </div>

        <div className="flex items-center gap-1 bg-[#14120F] border border-[#383229] rounded-lg p-0.5 font-mono text-[10px]">
          {(
            [
              { id: "auto", label: "Auto" },
              { id: "coastal", label: "Coastal & Ghats" },
              { id: "karnataka", label: "All Karnataka" },
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => setManualViewMode(mode.id)}
              className={`px-2 py-1 rounded uppercase tracking-wider transition-colors cursor-pointer ${
                manualViewMode === mode.id
                  ? "bg-[#B08D3F] text-[#14120F] font-bold"
                  : "text-[#F6F3EC]/70 hover:text-white"
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>
      </div>

      {/* Cartographic SVG Map */}
      <div className="relative bg-[#111516]">
        <svg
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          className="w-full h-auto block select-none"
          role="img"
          aria-label="Interactive route map of Karnataka and Coastal destinations"
        >
          <defs>
            <linearGradient id="arabianSeaGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0E2226" />
              <stop offset="100%" stopColor="#16353A" />
            </linearGradient>
            <linearGradient id="landGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#181612" />
              <stop offset="100%" stopColor="#12100D" />
            </linearGradient>
            <filter id="goldGlow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="2.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Land Base */}
          <rect width={SVG_W} height={SVG_H} fill="url(#landGrad)" />

          {/* Subtle Lat/Lng Coordinate Grid */}
          {[12.5, 13.5, 14.5, 15.5].map((lat) => {
            const { y } = project(lat, bounds.minLng);
            if (y < 10 || y > SVG_H - 10) return null;
            return (
              <g key={`lat-${lat}`}>
                <line
                  x1={0}
                  y1={y}
                  x2={SVG_W}
                  y2={y}
                  stroke="#B08D3F"
                  strokeOpacity={0.08}
                  strokeDasharray="3 5"
                />
                <text
                  x={SVG_W - 8}
                  y={y - 4}
                  textAnchor="end"
                  fill="#B08D3F"
                  fillOpacity={0.35}
                  fontSize="8"
                  fontFamily="monospace"
                >
                  {lat.toFixed(1)}°N
                </text>
              </g>
            );
          })}

          {[74.5, 75.5, 76.5, 77.5].map((lng) => {
            const { x } = project(bounds.minLat, lng);
            if (x < 20 || x > SVG_W - 20) return null;
            return (
              <g key={`lng-${lng}`}>
                <line
                  x1={x}
                  y1={0}
                  x2={x}
                  y2={SVG_H}
                  stroke="#B08D3F"
                  strokeOpacity={0.08}
                  strokeDasharray="3 5"
                />
                <text
                  x={x + 4}
                  y={SVG_H - 8}
                  fill="#B08D3F"
                  fillOpacity={0.35}
                  fontSize="8"
                  fontFamily="monospace"
                >
                  {lng.toFixed(1)}°E
                </text>
              </g>
            );
          })}

          {/* Arabian Sea Fill + Coastline */}
          <polygon points={seaPolygonPoints} fill="url(#arabianSeaGrad)" />
          <path
            d={coastlinePath}
            fill="none"
            stroke="#2E6B6B"
            strokeWidth="1.8"
            strokeOpacity="0.85"
          />

          {/* Western Ghats Ridge Line */}
          <path
            d={ghatsPath}
            fill="none"
            stroke="#B08D3F"
            strokeWidth="1.2"
            strokeOpacity="0.22"
            strokeDasharray="6 6"
          />

          {/* Subtle Region Labels */}
          <text
            x={34}
            y={SVG_H - 54}
            fill="#4DA3A3"
            fillOpacity={0.45}
            fontSize="10"
            letterSpacing="3"
            fontFamily="monospace"
          >
            ARABIAN SEA
          </text>
          {(() => {
            const ghatLbl = project(13.2, 75.35);
            return (
              <text
                x={ghatLbl.x}
                y={ghatLbl.y}
                fill="#B08D3F"
                fillOpacity={0.25}
                fontSize="9"
                letterSpacing="2"
                fontFamily="monospace"
                transform={`rotate(-28 ${ghatLbl.x} ${ghatLbl.y})`}
              >
                WESTERN GHATS
              </text>
            );
          })()}

          {/* Return Leg (Dashed Teal Arc) */}
          {returnSegment && (
            <path
              d={returnSegment}
              fill="none"
              stroke="#2E6B6B"
              strokeWidth="2"
              strokeDasharray="5 5"
              strokeOpacity="0.85"
            />
          )}

          {/* Outbound Route Paths (Animated Brass Gold) */}
          {outboundSegments.map((seg) => (
            <g key={seg.key}>
              <motion.path
                d={seg.d}
                fill="none"
                stroke="#E0C068"
                strokeWidth="2.8"
                strokeLinecap="round"
                filter="url(#goldGlow)"
                initial={shouldReduceMotion ? false : { pathLength: 0.15, opacity: 0.5 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration: 0.55, ease: "easeOut" }}
              />
            </g>
          ))}

          {/* Unselected Catalog Destinations (Interactive Click-to-Add Pins) */}
          {TRIP_DESTINATIONS.filter((d) => !selectedIds.has(d.id)).map((dest) => {
            const p = project(dest.lat, dest.lng);
            if (p.x < 14 || p.x > SVG_W - 14 || p.y < 14 || p.y > SVG_H - 14) {
              return null;
            }
            const nearRightEdge = p.x > SVG_W - 95;
            return (
              <g
                key={dest.id}
                role="button"
                tabIndex={0}
                aria-label={`Add ${dest.shortName} to itinerary`}
                onClick={() => onAddDestination(dest)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onAddDestination(dest);
                  }
                }}
                className="cursor-pointer group focus:outline-none"
              >
                <circle cx={p.x} cy={p.y} r={11} fill="transparent" />
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={4.2}
                  fill="#1C1914"
                  stroke="#B08D3F"
                  strokeOpacity={0.65}
                  strokeWidth={1.5}
                />
                <text
                  x={nearRightEdge ? p.x - 8 : p.x + 7}
                  y={p.y + 3}
                  textAnchor={nearRightEdge ? "end" : "start"}
                  fill="#F6F3EC"
                  fillOpacity={0.68}
                  fontSize="9.5"
                  fontFamily="sans-serif"
                >
                  {dest.shortName}
                </text>
              </g>
            );
          })}

          {/* Selected Active Stops (Numbered Brass Waypoint Pins) */}
          {mappedStops.map(({ stop, orderNumber }) => {
            const p = project(stop.lat!, stop.lng!);
            const isStart = orderNumber === 1;
            const isInspected = inspectedStop?.uid === stop.uid;
            const pillW = Math.max(46, stop.shortName.length * 6.2 + 10);
            const flipLeft = p.x + 13 + pillW > SVG_W - 8;
            const rectX = flipLeft ? p.x - 13 - pillW : p.x + 13;
            return (
              <g
                key={stop.uid}
                role="button"
                tabIndex={0}
                aria-label={`Stop ${orderNumber}: ${stop.shortName}`}
                onClick={() => setInspectedStopUid(stop.uid)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setInspectedStopUid(stop.uid);
                  }
                }}
                className="cursor-pointer focus:outline-none"
              >
                {isInspected && (
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={17}
                    fill="none"
                    stroke="#E0C068"
                    strokeOpacity={0.5}
                    strokeWidth={1.5}
                  />
                )}
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={11.5}
                  fill={isStart ? "#1F4C4C" : "#14120F"}
                  stroke="#E0C068"
                  strokeWidth={2}
                />
                <text
                  x={p.x}
                  y={p.y + 3.5}
                  textAnchor="middle"
                  fill="#E0C068"
                  fontSize="9.5"
                  fontWeight="bold"
                  fontFamily="monospace"
                >
                  {orderNumber}
                </text>
                <rect
                  x={rectX}
                  y={p.y - 9}
                  width={pillW}
                  height={18}
                  rx={4}
                  fill="#14120F"
                  fillOpacity={0.9}
                  stroke="#B08D3F"
                  strokeOpacity={0.65}
                  strokeWidth={0.8}
                />
                <text
                  x={rectX + 5}
                  y={p.y + 3}
                  fill="#F6F3EC"
                  fontSize="9.5"
                  fontWeight="600"
                  fontFamily="sans-serif"
                >
                  {stop.shortName}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Quick Map Legend Overlay */}
        <div className="px-4 py-2 bg-[#14120F]/95 border-t border-[#383229] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#F6F3EC]/70">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#1F4C4C] border border-[#E0C068]" />
              <span>Start</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#14120F] border border-[#E0C068]" />
              <span>Active Stop</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Plus className="w-3 h-3 text-[#B08D3F]" />
              <span>Tap dimmed pins to add</span>
            </span>
            {isRoundTrip && mappedStops.length >= 2 && (
              <span className="inline-flex items-center gap-1.5 text-[#4DA3A3]">
                <RotateCcw className="w-3 h-3" />
                <span>Return leg</span>
              </span>
            )}
          </div>

          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[#E0C068] hover:text-white font-bold transition-colors"
          >
            <span>Open in Google Maps</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      {/* Inspected Stop Strip */}
      {inspectedStop && (
        <div className="p-3.5 sm:p-4 bg-[#1C1914] border-t border-[#383229] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {inspectedStop.imageSrc ? (
              <div className="relative w-12 h-12 rounded-lg overflow-hidden border border-[#B08D3F]/50 shrink-0">
                <Image
                  src={inspectedStop.imageSrc}
                  alt={inspectedStop.imageAlt || inspectedStop.name}
                  fill
                  sizes="48px"
                  className="object-cover"
                />
              </div>
            ) : (
              <div className="w-12 h-12 rounded-lg bg-[#14120F] border border-[#383229] flex items-center justify-center shrink-0">
                <MapPin className="w-5 h-5 text-[#C9A227]" />
              </div>
            )}

            <div className="min-w-0">
              <div className="font-mono text-[10px] text-[#C9A227] uppercase tracking-wider truncate">
                {inspectedStop.regionLabel}
              </div>
              <div className="font-display text-sm font-bold text-[#F6F3EC] truncate">
                {inspectedStop.name}
              </div>
              <div className="font-mono text-[11px] text-[#F6F3EC]/65">
                {summary.mappedLegCount > 0
                  ? `Total mapped route: ~${summary.totalMappedDistanceKm} km · ~${summary.totalDurationLabel}`
                  : "Add at least 2 mapped stops for distance"}
              </div>
            </div>
          </div>

          {stops.length > 1 && (
            <button
              type="button"
              onClick={() => onRemoveStop(inspectedStop.uid)}
              aria-label={`Remove ${inspectedStop.shortName}`}
              className="p-2 rounded-lg bg-[#14120F] border border-[#383229] hover:border-red-400/60 text-[#F6F3EC]/70 hover:text-red-300 transition-colors shrink-0 cursor-pointer"
              title="Remove stop"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
