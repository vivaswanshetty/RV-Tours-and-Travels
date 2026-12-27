"use client";

import React, { useMemo, useState, useRef } from "react";
import Image from "next/image";
import { motion, useReducedMotion } from "motion/react";
import {
  MapPin,
  ExternalLink,
  Plus,
  Trash2,
  Compass,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  Move,
  Globe,
} from "lucide-react";
import {
  TRIP_DESTINATIONS,
  SEARCHABLE_INDIA_PLACES,
  buildGoogleMapsRouteUrl,
  searchablePlaceToStop,
  type ItineraryStop,
  type ItinerarySummary,
  type TripDestination,
} from "@/lib/trip-planner";
import {
  INDIA_OUTLINE_GEO,
  SRI_LANKA_OUTLINE_GEO,
  KARNATAKA_OUTLINE_GEO,
  GHATS_RIDGE_GEO,
  INDIA_MAP_LANDMARKS,
} from "@/lib/india-geo";

interface TripMapCanvasProps {
  stops: ItineraryStop[];
  isRoundTrip: boolean;
  summary: ItinerarySummary;
  onAddDestination: (dest: TripDestination) => void;
  onAddPlaceStop: (stop: ItineraryStop) => void;
  onRemoveStop: (uid: string) => void;
}

type MapRegionMode = "fit" | "coastal" | "karnataka" | "india";

interface GeoBounds {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

interface LabelBox {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

const SVG_W = 680;
const SVG_H = 500;

function boxesOverlap(a: LabelBox, b: LabelBox, margin = 4): boolean {
  return !(
    a.x2 + margin < b.x1 ||
    a.x1 - margin > b.x2 ||
    a.y2 + margin < b.y1 ||
    a.y1 - margin > b.y2
  );
}

function buildPolygonString(
  coords: [number, number][],
  project: (lat: number, lng: number) => { x: number; y: number }
): string {
  return coords
    .map(([lat, lng]) => {
      const p = project(lat, lng);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(" ");
}

function buildPathString(
  coords: [number, number][],
  project: (lat: number, lng: number) => { x: number; y: number }
): string {
  return coords
    .map(([lat, lng], idx) => {
      const p = project(lat, lng);
      return `${idx === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
    })
    .join(" ");
}

export default function TripMapCanvas({
  stops,
  isRoundTrip,
  summary,
  onAddDestination,
  onAddPlaceStop,
  onRemoveStop,
}: TripMapCanvasProps) {
  const shouldReduceMotion = useReducedMotion();
  const [regionMode, setRegionMode] = useState<MapRegionMode>("fit");
  const [mapDisplayMode, setMapDisplayMode] = useState<"vector" | "google">("vector");
  const [zoomFactor, setZoomFactor] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [inspectedStopUid, setInspectedStopUid] = useState<string | null>(null);
  const mapStopSeqRef = useRef(1);

  const dragStateRef = useRef<{
    dragging: boolean;
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
    didDrag: boolean;
  }>({
    dragging: false,
    startX: 0,
    startY: 0,
    origPanX: 0,
    origPanY: 0,
    didDrag: false,
  });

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

  // Compute geographic bounds for selected region mode
  const baseBounds: GeoBounds = useMemo(() => {
    if (regionMode === "coastal") {
      return { minLat: 12.15, maxLat: 15.45, minLng: 73.7, maxLng: 76.05 };
    }
    if (regionMode === "karnataka") {
      return { minLat: 11.2, maxLat: 18.7, minLng: 73.3, maxLng: 78.8 };
    }
    if (regionMode === "india") {
      return { minLat: 5.8, maxLat: 37.5, minLng: 67.2, maxLng: 98.0 };
    }

    // "fit": fit snugly around active mapped stops with minimum context
    if (mappedStops.length === 0) {
      return { minLat: 11.8, maxLat: 15.6, minLng: 73.6, maxLng: 77.6 };
    }

    let minLat = Infinity;
    let maxLat = -Infinity;
    let minLng = Infinity;
    let maxLng = -Infinity;
    for (const { stop } of mappedStops) {
      if (stop.lat! < minLat) minLat = stop.lat!;
      if (stop.lat! > maxLat) maxLat = stop.lat!;
      if (stop.lng! < minLng) minLng = stop.lng!;
      if (stop.lng! > maxLng) maxLng = stop.lng!;
    }

    const padLat = Math.max(0.65, (maxLat - minLat) * 0.28);
    const padLng = Math.max(0.65, (maxLng - minLng) * 0.28);

    return {
      minLat: minLat - padLat,
      maxLat: maxLat + padLat,
      minLng: minLng - padLng,
      maxLng: maxLng + padLng,
    };
  }, [regionMode, mappedStops]);

  // Apply aspect-ratio-preserving projection with cosine-latitude scaling, zoom & pan
  const project = useMemo(() => {
    const pad = 42;
    const drawW = SVG_W - pad * 2;
    const drawH = SVG_H - pad * 2;

    const midLat = (baseBounds.minLat + baseBounds.maxLat) / 2;
    const midLng = (baseBounds.minLng + baseBounds.maxLng) / 2;
    const cosLat = Math.cos((midLat * Math.PI) / 180);

    const spanLng = Math.max(0.8, (baseBounds.maxLng - baseBounds.minLng) * cosLat);
    const spanLat = Math.max(0.8, baseBounds.maxLat - baseBounds.minLat);

    const baseScale = Math.min(drawW / spanLng, drawH / spanLat);
    const effectiveScale = baseScale * zoomFactor;

    return (lat: number, lng: number) => {
      const dx = (lng - midLng) * cosLat * effectiveScale;
      const dy = (midLat - lat) * effectiveScale;
      return {
        x: SVG_W / 2 + dx + panOffset.x,
        y: SVG_H / 2 + dy + panOffset.y,
      };
    };
  }, [baseBounds, zoomFactor, panOffset]);

  const handleSelectRegionMode = (mode: MapRegionMode) => {
    setRegionMode(mode);
    setZoomFactor(1);
    setPanOffset({ x: 0, y: 0 });
  };

  const handleZoom = (multiplier: number) => {
    setZoomFactor((prev) => Math.max(0.65, Math.min(4.5, Number((prev * multiplier).toFixed(2)))));
  };

  const handleResetView = () => {
    setZoomFactor(1);
    setPanOffset({ x: 0, y: 0 });
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    // Do not hijack clicks on interactive pin groups
    if ((e.target as Element).closest("[data-map-pin='true']")) return;
    dragStateRef.current = {
      dragging: true,
      startX: e.clientX,
      startY: e.clientY,
      origPanX: panOffset.x,
      origPanY: panOffset.y,
      didDrag: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragStateRef.current.dragging) return;
    const dx = e.clientX - dragStateRef.current.startX;
    const dy = e.clientY - dragStateRef.current.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      dragStateRef.current.didDrag = true;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = SVG_W / Math.max(1, rect.width);
    const scaleY = SVG_H / Math.max(1, rect.height);
    setPanOffset({
      x: dragStateRef.current.origPanX + dx * scaleX,
      y: dragStateRef.current.origPanY + dy * scaleY,
    });
  };

  const handlePointerUp = () => {
    dragStateRef.current.dragging = false;
  };

  const indiaPolygon = useMemo(
    () => buildPolygonString(INDIA_OUTLINE_GEO, project),
    [project]
  );
  const sriLankaPolygon = useMemo(
    () => buildPolygonString(SRI_LANKA_OUTLINE_GEO, project),
    [project]
  );
  const karnatakaPolygon = useMemo(
    () => buildPolygonString(KARNATAKA_OUTLINE_GEO, project),
    [project]
  );
  const ghatsPath = useMemo(
    () => buildPathString(GHATS_RIDGE_GEO, project),
    [project]
  );

  // Build smooth curved route paths between mapped stops
  const outboundSegments = useMemo(() => {
    const segs: { d: string; key: string }[] = [];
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

  // Collision-aware label placement for both active stops and background pins
  const { activePinPlacements, backgroundPins } = useMemo(() => {
    const occupied: LabelBox[] = [];

    // Reserve circular marker boxes for active stops first so background labels don't collide
    const projectedActives = mappedStops.map(({ stop, orderNumber }) => {
      const p = project(stop.lat!, stop.lng!);
      occupied.push({ x1: p.x - 13, y1: p.y - 13, x2: p.x + 13, y2: p.y + 13 });
      return { stop, orderNumber, p };
    });

    const activePlacements = projectedActives.map(({ stop, orderNumber, p }) => {
      const pillW = Math.max(52, stop.shortName.length * 6.3 + 12);
      const pillH = 19;

      const candidates: { rectX: number; rectY: number }[] = [
        { rectX: p.x + 14, rectY: p.y - pillH / 2 }, // right
        { rectX: p.x - 14 - pillW, rectY: p.y - pillH / 2 }, // left
        { rectX: p.x - pillW / 2, rectY: p.y - 14 - pillH }, // top
        { rectX: p.x - pillW / 2, rectY: p.y + 14 }, // bottom
      ];

      let chosen = candidates[0];
      for (const cand of candidates) {
        if (
          cand.rectX < 6 ||
          cand.rectX + pillW > SVG_W - 6 ||
          cand.rectY < 6 ||
          cand.rectY + pillH > SVG_H - 6
        ) {
          continue;
        }
        const box: LabelBox = {
          x1: cand.rectX,
          y1: cand.rectY,
          x2: cand.rectX + pillW,
          y2: cand.rectY + pillH,
        };
        if (!occupied.some((o) => boxesOverlap(box, o, 3))) {
          chosen = cand;
          break;
        }
      }

      occupied.push({
        x1: chosen.rectX,
        y1: chosen.rectY,
        x2: chosen.rectX + pillW,
        y2: chosen.rectY + pillH,
      });

      return { stop, orderNumber, p, pillW, pillH, ...chosen };
    });

    // Build candidate unselected clickable pins: Karnataka core + India national cities
    const combinedUnselected: {
      id: string;
      label: string;
      lat: number;
      lng: number;
      kind: "dest" | "india";
    }[] = [];

    if (regionMode !== "india" || zoomFactor > 1.8) {
      for (const d of TRIP_DESTINATIONS) {
        if (!selectedIds.has(d.id)) {
          combinedUnselected.push({
            id: d.id,
            label: d.shortName,
            lat: d.lat,
            lng: d.lng,
            kind: "dest",
          });
        }
      }
    } else {
      // In Full India overview, show Udupi/Goa/Bengaluru/Mysuru/Hampi + national landmarks
      for (const id of ["udupi", "goa", "bengaluru", "hampi", "mysuru"]) {
        const d = TRIP_DESTINATIONS.find((x) => x.id === id);
        if (d && !selectedIds.has(d.id)) {
          combinedUnselected.push({
            id: d.id,
            label: d.shortName,
            lat: d.lat,
            lng: d.lng,
            kind: "dest",
          });
        }
      }
    }

    for (const lm of INDIA_MAP_LANDMARKS) {
      if (!selectedIds.has(lm.id)) {
        combinedUnselected.push({
          id: lm.id,
          label: lm.label,
          lat: lm.lat,
          lng: lm.lng,
          kind: "india",
        });
      }
    }

    const bgPins = combinedUnselected
      .map((item) => {
        const p = project(item.lat, item.lng);
        if (p.x < 12 || p.x > SVG_W - 12 || p.y < 12 || p.y > SVG_H - 12) {
          return null;
        }
        const labelW = item.label.length * 5.8 + 6;
        const placeLeft = p.x > SVG_W - labelW - 20;
        const textX = placeLeft ? p.x - 8 : p.x + 8;
        const labelBox: LabelBox = placeLeft
          ? { x1: textX - labelW, y1: p.y - 7, x2: textX, y2: p.y + 6 }
          : { x1: textX, y1: p.y - 7, x2: textX + labelW, y2: p.y + 6 };

        const dotBox: LabelBox = { x1: p.x - 5, y1: p.y - 5, x2: p.x + 5, y2: p.y + 5 };
        if (occupied.some((o) => boxesOverlap(dotBox, o, 2))) {
          return null;
        }

        const showLabel = !occupied.some((o) => boxesOverlap(labelBox, o, 4));
        if (showLabel) {
          occupied.push(labelBox);
        }

        return {
          ...item,
          p,
          showLabel,
          placeLeft,
          textX,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    return { activePinPlacements: activePlacements, backgroundPins: bgPins };
  }, [mappedStops, project, selectedIds, regionMode, zoomFactor]);

  const handleBackgroundPinClick = (item: {
    id: string;
    kind: "dest" | "india";
  }) => {
    if (dragStateRef.current.didDrag) return;
    if (item.kind === "dest") {
      const dest = TRIP_DESTINATIONS.find((d) => d.id === item.id);
      if (dest) onAddDestination(dest);
      return;
    }
    const searchable = SEARCHABLE_INDIA_PLACES.find((p) => p.id === item.id);
    if (searchable) {
      onAddPlaceStop(searchablePlaceToStop(searchable, `map-${mapStopSeqRef.current++}`));
    }
  };

  const inspectedStop =
    stops.find((s) => s.uid === inspectedStopUid) ??
    stops[stops.length - 1] ??
    null;

  const googleMapsUrl = buildGoogleMapsRouteUrl(stops, isRoundTrip);
  const googleEmbedQuery = encodeURIComponent(
    inspectedStop ? `${inspectedStop.name}, India` : "Udupi, Karnataka, India"
  );

  // Subtle lat/lng grid lines adjusted for zoom span
  const latStep = regionMode === "india" ? 5 : 1;
  const latLines = useMemo(() => {
    const lines: number[] = [];
    for (let lat = 5; lat <= 35; lat += latStep) {
      lines.push(lat);
    }
    return lines;
  }, [latStep]);

  const lngLines = useMemo(() => {
    const lines: number[] = [];
    for (let lng = 70; lng <= 95; lng += latStep) {
      lines.push(lng);
    }
    return lines;
  }, [latStep]);

  return (
    <div className="bg-[#14120F] text-[#F6F3EC] border border-[#383229] rounded-2xl overflow-hidden shadow-xl">
      {/* Map Header Bar */}
      <div className="px-4 sm:px-5 py-3 bg-[#181510] border-b border-[#383229] flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <Compass className="w-4 h-4 text-[#C9A227]" />
          <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#E0C068]">
            Interactive India &amp; Karnataka Route Map
          </span>
        </div>

        {/* Switch between Custom Interactive Route Map and Google Maps Embed */}
        <div className="flex items-center gap-1 bg-[#14120F] border border-[#383229] rounded-lg p-0.5 font-mono text-[10px]">
          <button
            type="button"
            onClick={() => setMapDisplayMode("vector")}
            className={`px-2.5 py-1 rounded uppercase tracking-wider transition-colors cursor-pointer ${
              mapDisplayMode === "vector"
                ? "bg-[#B08D3F] text-[#14120F] font-bold"
                : "text-[#F6F3EC]/70 hover:text-white"
            }`}
          >
            Route Map
          </button>
          <button
            type="button"
            onClick={() => setMapDisplayMode("google")}
            className={`px-2.5 py-1 rounded uppercase tracking-wider transition-colors cursor-pointer inline-flex items-center gap-1 ${
              mapDisplayMode === "google"
                ? "bg-[#B08D3F] text-[#14120F] font-bold"
                : "text-[#F6F3EC]/70 hover:text-white"
            }`}
          >
            <Globe className="w-3 h-3" />
            <span>Google Maps</span>
          </button>
        </div>
      </div>

      {mapDisplayMode === "vector" ? (
        <>
          {/* Region Preset Toolbar */}
          <div className="px-4 py-2.5 bg-[#14120F] border-b border-[#383229]/80 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1 font-mono text-[10px]">
              {(
                [
                  { id: "fit", label: "Fit Route" },
                  { id: "coastal", label: "Coastal & Ghats" },
                  { id: "karnataka", label: "Karnataka" },
                  { id: "india", label: "Full India" },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => handleSelectRegionMode(mode.id)}
                  className={`px-2.5 py-1 rounded-md uppercase tracking-wider transition-colors cursor-pointer border ${
                    regionMode === mode.id
                      ? "bg-[#B08D3F] text-[#14120F] border-[#E0C068] font-bold"
                      : "bg-[#1C1914] text-[#F6F3EC]/75 border-[#383229] hover:border-[#B08D3F] hover:text-white"
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>

            {/* Interactive Zoom & Reset Controls */}
            <div className="flex items-center gap-1 font-mono text-[10px]">
              <button
                type="button"
                onClick={() => handleZoom(1.35)}
                aria-label="Zoom in map"
                title="Zoom In"
                className="p-1.5 rounded bg-[#1C1914] border border-[#383229] hover:border-[#B08D3F] text-[#F6F3EC]/85 hover:text-[#E0C068] transition-colors cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleZoom(1 / 1.35)}
                aria-label="Zoom out map"
                title="Zoom Out"
                className="p-1.5 rounded bg-[#1C1914] border border-[#383229] hover:border-[#B08D3F] text-[#F6F3EC]/85 hover:text-[#E0C068] transition-colors cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              {(zoomFactor !== 1 || panOffset.x !== 0 || panOffset.y !== 0) && (
                <button
                  type="button"
                  onClick={handleResetView}
                  title="Reset Pan & Zoom"
                  className="px-2 py-1 rounded bg-[#1C1914] border border-[#383229] hover:border-[#B08D3F] text-[#E0C068] transition-colors cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          {/* Interactive SVG Map Canvas */}
          <div className="relative bg-[#0B1D22]">
            <svg
              viewBox={`0 0 ${SVG_W} ${SVG_H}`}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="w-full h-auto block select-none cursor-grab active:cursor-grabbing touch-none"
              role="img"
              aria-label="Interactive Full-India and Karnataka route map"
            >
              <defs>
                <radialGradient id="oceanGlow" cx="35%" cy="65%" r="75%">
                  <stop offset="0%" stopColor="#123139" />
                  <stop offset="100%" stopColor="#09181D" />
                </radialGradient>
                <linearGradient id="indiaLandGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#221E18" />
                  <stop offset="100%" stopColor="#15130F" />
                </linearGradient>
                <filter id="routeGoldGlow" x="-30%" y="-30%" width="160%" height="160%">
                  <feGaussianBlur stdDeviation="2.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Ocean Backdrop */}
              <rect width={SVG_W} height={SVG_H} fill="url(#oceanGlow)" />

              {/* Coordinate Grid */}
              {latLines.map((lat) => {
                const { y } = project(lat, 75);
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
                      strokeDasharray="3 6"
                    />
                    <text
                      x={SVG_W - 8}
                      y={y - 3}
                      textAnchor="end"
                      fill="#B08D3F"
                      fillOpacity={0.35}
                      fontSize="8"
                      fontFamily="monospace"
                    >
                      {lat}°N
                    </text>
                  </g>
                );
              })}

              {lngLines.map((lng) => {
                const { x } = project(15, lng);
                if (x < 16 || x > SVG_W - 16) return null;
                return (
                  <g key={`lng-${lng}`}>
                    <line
                      x1={x}
                      y1={0}
                      x2={x}
                      y2={SVG_H}
                      stroke="#B08D3F"
                      strokeOpacity={0.08}
                      strokeDasharray="3 6"
                    />
                    <text
                      x={x + 4}
                      y={SVG_H - 8}
                      fill="#B08D3F"
                      fillOpacity={0.35}
                      fontSize="8"
                      fontFamily="monospace"
                    >
                      {lng}°E
                    </text>
                  </g>
                );
              })}

              {/* Full India Landmass */}
              <polygon
                points={indiaPolygon}
                fill="url(#indiaLandGrad)"
                stroke="#B08D3F"
                strokeOpacity={0.42}
                strokeWidth={1.3}
                strokeLinejoin="round"
              />

              {/* Sri Lanka */}
              <polygon
                points={sriLankaPolygon}
                fill="#181612"
                stroke="#B08D3F"
                strokeOpacity={0.25}
                strokeWidth={1}
              />

              {/* Karnataka Home State Highlight */}
              <polygon
                points={karnatakaPolygon}
                fill="#B08D3F"
                fillOpacity={0.11}
                stroke="#E0C068"
                strokeOpacity={0.48}
                strokeWidth={1.3}
                strokeDasharray="4 3"
              />

              {/* Western Ghats Ridge */}
              <path
                d={ghatsPath}
                fill="none"
                stroke="#B08D3F"
                strokeWidth="1.2"
                strokeOpacity="0.22"
                strokeDasharray="5 5"
              />

              {/* Sea Labels */}
              {(() => {
                const arabianPos = project(14.0, 71.2);
                const bayPos = project(14.5, 84.5);
                return (
                  <>
                    {arabianPos.x > 10 &&
                      arabianPos.x < SVG_W - 10 &&
                      arabianPos.y > 10 &&
                      arabianPos.y < SVG_H - 10 && (
                        <text
                          x={arabianPos.x}
                          y={arabianPos.y}
                          textAnchor="middle"
                          fill="#4DA3A3"
                          fillOpacity={0.4}
                          fontSize="9"
                          letterSpacing="2.5"
                          fontFamily="monospace"
                        >
                          ARABIAN SEA
                        </text>
                      )}
                    {bayPos.x > 10 &&
                      bayPos.x < SVG_W - 10 &&
                      bayPos.y > 10 &&
                      bayPos.y < SVG_H - 10 && (
                        <text
                          x={bayPos.x}
                          y={bayPos.y}
                          textAnchor="middle"
                          fill="#4DA3A3"
                          fillOpacity={0.35}
                          fontSize="9"
                          letterSpacing="2.5"
                          fontFamily="monospace"
                        >
                          BAY OF BENGAL
                        </text>
                      )}
                  </>
                );
              })()}

              {/* Return Leg */}
              {returnSegment && (
                <path
                  d={returnSegment}
                  fill="none"
                  stroke="#4DA3A3"
                  strokeWidth="2"
                  strokeDasharray="5 5"
                  strokeOpacity="0.88"
                />
              )}

              {/* Outbound Route Paths */}
              {outboundSegments.map((seg) => (
                <motion.path
                  key={seg.key}
                  d={seg.d}
                  fill="none"
                  stroke="#E0C068"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  filter="url(#routeGoldGlow)"
                  initial={shouldReduceMotion ? false : { pathLength: 0.15, opacity: 0.5 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ duration: 0.5, ease: "easeOut" }}
                />
              ))}

              {/* Unselected Interactive Pins (Collision-Filtered Labels) */}
              {backgroundPins.map((item) => (
                <g
                  key={`${item.kind}-${item.id}`}
                  data-map-pin="true"
                  role="button"
                  tabIndex={0}
                  aria-label={`Add ${item.label} to route`}
                  onClick={() => handleBackgroundPinClick(item)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleBackgroundPinClick(item);
                    }
                  }}
                  className="cursor-pointer focus:outline-none"
                >
                  <title>{`Click to add ${item.label}`}</title>
                  <circle cx={item.p.x} cy={item.p.y} r={10} fill="transparent" />
                  <circle
                    cx={item.p.x}
                    cy={item.p.y}
                    r={item.kind === "india" ? 3.5 : 4.2}
                    fill="#1C1914"
                    stroke={item.kind === "india" ? "#4DA3A3" : "#B08D3F"}
                    strokeOpacity={0.85}
                    strokeWidth={1.4}
                  />
                  {item.showLabel && (
                    <text
                      x={item.textX}
                      y={item.p.y + 3}
                      textAnchor={item.placeLeft ? "end" : "start"}
                      fill="#F6F3EC"
                      fillOpacity={0.78}
                      fontSize="9.5"
                      fontFamily="sans-serif"
                    >
                      {item.label}
                    </text>
                  )}
                </g>
              ))}

              {/* Active Numbered Waypoint Pins (Collision-Free Labels) */}
              {activePinPlacements.map((item) => {
                const isStart = item.orderNumber === 1;
                const isInspected = inspectedStop?.uid === item.stop.uid;
                return (
                  <g
                    key={item.stop.uid}
                    data-map-pin="true"
                    role="button"
                    tabIndex={0}
                    aria-label={`Stop ${item.orderNumber}: ${item.stop.shortName}`}
                    onClick={() => setInspectedStopUid(item.stop.uid)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setInspectedStopUid(item.stop.uid);
                      }
                    }}
                    className="cursor-pointer focus:outline-none"
                  >
                    {isInspected && (
                      <circle
                        cx={item.p.x}
                        cy={item.p.y}
                        r={17}
                        fill="none"
                        stroke="#E0C068"
                        strokeOpacity={0.55}
                        strokeWidth={1.5}
                      />
                    )}
                    <circle
                      cx={item.p.x}
                      cy={item.p.y}
                      r={11.5}
                      fill={isStart ? "#1F4C4C" : "#14120F"}
                      stroke="#E0C068"
                      strokeWidth={2}
                    />
                    <text
                      x={item.p.x}
                      y={item.p.y + 3.5}
                      textAnchor="middle"
                      fill="#E0C068"
                      fontSize="9.5"
                      fontWeight="bold"
                      fontFamily="monospace"
                    >
                      {item.orderNumber}
                    </text>
                    <rect
                      x={item.rectX}
                      y={item.rectY}
                      width={item.pillW}
                      height={item.pillH}
                      rx={4}
                      fill="#14120F"
                      fillOpacity={0.94}
                      stroke="#B08D3F"
                      strokeOpacity={0.75}
                      strokeWidth={0.9}
                    />
                    <text
                      x={item.rectX + 6}
                      y={item.rectY + 13}
                      fill="#F6F3EC"
                      fontSize="9.5"
                      fontWeight="600"
                      fontFamily="sans-serif"
                    >
                      {item.stop.shortName}
                    </text>
                  </g>
                );
              })}
            </svg>

            {/* Quick Hint & Google Maps Link Bar */}
            <div className="px-4 py-2 bg-[#14120F]/95 border-t border-[#383229] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#F6F3EC]/75">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <Move className="w-3 h-3 text-[#B08D3F]" />
                  <span>Drag to pan</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <Plus className="w-3 h-3 text-[#B08D3F]" />
                  <span>Tap city pins to add</span>
                </span>
                {isRoundTrip && mappedStops.length >= 2 && (
                  <span className="inline-flex items-center gap-1 text-[#4DA3A3]">
                    <RotateCcw className="w-3 h-3" />
                    <span>Return leg</span>
                  </span>
                )}
              </div>

              <a
                href={googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#E0C068] hover:text-white font-bold transition-colors whitespace-nowrap"
              >
                <span>Turn-by-Turn in Google Maps</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </>
      ) : (
        /* Live Google Maps Embed View */
        <div className="relative bg-[#14120F]">
          <div className="aspect-[4/3] w-full">
            <iframe
              title={`Google Maps Preview - ${inspectedStop?.name || "Udupi"}`}
              src={`https://maps.google.com/maps?q=${googleEmbedQuery}&t=&z=9&ie=UTF8&iwloc=&output=embed`}
              width="100%"
              height="100%"
              style={{ border: 0 }}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="w-full h-full"
            />
          </div>
          <div className="px-4 py-2.5 bg-[#14120F] border-t border-[#383229] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#F6F3EC]/75">
            <span>Showing {inspectedStop?.shortName || "Udupi"} · Select any stop to inspect</span>
            <a
              href={googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#E0C068] hover:text-white font-bold"
            >
              <span>Open Full Multi-Stop Route</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      )}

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
