"use client";

import React, { useEffect, useRef, useState, useMemo } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import Image from "next/image";
import {
  MapPin,
  ExternalLink,
  RotateCcw,
  Globe,
  Layers,
  MousePointerClick,
  Trash2,
  Loader2,
  Navigation,
} from "lucide-react";
import {
  TRIP_DESTINATIONS,
  SEARCHABLE_INDIA_PLACES,
  buildGoogleMapsRouteUrl,
  searchablePlaceToStop,
  formatDuration,
  type ItineraryStop,
  type ItinerarySummary,
  type TripDestination,
} from "@/lib/trip-planner";

export interface LiveRouteMetrics {
  distanceKm: number;
  durationLabel: string;
  source: "osrm" | "estimated";
}

interface LeafletTripMapProps {
  stops: ItineraryStop[];
  isRoundTrip: boolean;
  summary: ItinerarySummary;
  onAddDestination: (dest: TripDestination) => void;
  onAddPlaceStop: (stop: ItineraryStop) => void;
  onRemoveStop: (uid: string) => void;
  onLiveMetricsChange?: (metrics: LiveRouteMetrics | null) => void;
}

type TileLayerId = "street" | "osm" | "satellite";
type RegionPresetId = "fit" | "coastal" | "karnataka" | "india";

const TILE_LAYERS: Record<
  TileLayerId,
  { label: string; url: string; attribution: string; labelsUrl?: string }
> = {
  street: {
    label: "Street Map",
    url: "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; CARTO',
  },
  osm: {
    label: "Roads & Places",
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  },
  satellite: {
    label: "Satellite",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    labelsUrl: "https://{s}.basemaps.cartocdn.com/rastertiles/voyager_only_labels/{z}/{x}/{y}{r}.png",
    attribution: "&copy; Esri, Maxar &amp; OSM",
  },
};

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export default function LeafletTripMap({
  stops,
  isRoundTrip,
  summary,
  onAddDestination,
  onAddPlaceStop,
  onRemoveStop,
  onLiveMetricsChange,
}: LeafletTripMapProps) {
  const mapDivRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const labelsLayerRef = useRef<L.TileLayer | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const clickSeqRef = useRef(1);

  const [tileMode, setTileMode] = useState<TileLayerId>("street");
  const [regionMode, setRegionMode] = useState<RegionPresetId>("fit");
  const [clickToAddEnabled, setClickToAddEnabled] = useState(true);
  const [isResolvingClick, setIsResolvingClick] = useState(false);
  const [isFetchingRoute, setIsFetchingRoute] = useState(false);
  const [inspectedStopUid, setInspectedStopUid] = useState<string | null>(null);
  const [mapZoom, setMapZoom] = useState(8);
  const [roadGeoCoords, setRoadGeoCoords] = useState<[number, number][] | null>(null);

  // Keep latest callbacks in refs via effect so Leaflet listeners stay fresh
  const callbacksRef = useRef({
    onAddDestination,
    onAddPlaceStop,
    onRemoveStop,
    onLiveMetricsChange,
    clickToAddEnabled,
  });
  useEffect(() => {
    callbacksRef.current = {
      onAddDestination,
      onAddPlaceStop,
      onRemoveStop,
      onLiveMetricsChange,
      clickToAddEnabled,
    };
  });

  const mappedStops = useMemo(
    () =>
      stops
        .map((stop, idx) => ({ stop, orderNumber: idx + 1 }))
        .filter(
          (item) =>
            typeof item.stop.lat === "number" && typeof item.stop.lng === "number"
        ),
    [stops]
  );

  // 1. Initialize Leaflet map once
  useEffect(() => {
    if (!mapDivRef.current || mapRef.current) return;

    const map = L.map(mapDivRef.current, {
      center: [13.5, 74.9],
      zoom: 8,
      minZoom: 4,
      maxZoom: 18,
      zoomControl: false,
      scrollWheelZoom: true,
    });

    L.control.zoom({ position: "topright" }).addTo(map);
    L.control.scale({ imperial: false, position: "bottomleft" }).addTo(map);

    const routeGroup = L.layerGroup().addTo(map);
    const markersGroup = L.layerGroup().addTo(map);

    map.on("zoomend", () => {
      setMapZoom(map.getZoom());
    });

    // Interactive click-anywhere-on-map to pick and add a new stop
    map.on("click", async (ev: L.LeafletMouseEvent) => {
      if (!callbacksRef.current.clickToAddEnabled) return;
      const { lat, lng } = ev.latlng;
      const seq = clickSeqRef.current++;
      setIsResolvingClick(true);

      let label = `Pinned Spot (${lat.toFixed(2)}°N, ${lng.toFixed(2)}°E)`;
      let region = "Selected on Map";

      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3500);
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=12`,
          { signal: controller.signal }
        );
        clearTimeout(timer);
        if (res.ok) {
          const data = await res.json();
          const addr = data?.address || {};
          const primary =
            addr.city ||
            addr.town ||
            addr.village ||
            addr.suburb ||
            addr.county ||
            data?.name;
          const state = addr.state || "India";
          if (primary) {
            label = primary;
            region = addr.state_district ? `${addr.state_district}, ${state}` : state;
          }
        }
      } catch {
        // Fallback to coordinate label gracefully
      } finally {
        setIsResolvingClick(false);
      }

      const newStop: ItineraryStop = {
        uid: `pin-${Date.now()}-${seq}`,
        destinationId: null,
        name: label,
        shortName: label,
        regionLabel: region,
        lat,
        lng,
        terrain: "highway",
        isCustom: true,
      };
      callbacksRef.current.onAddPlaceStop(newStop);
    });

    mapRef.current = map;
    routeLayerRef.current = routeGroup;
    markersLayerRef.current = markersGroup;

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      labelsLayerRef.current = null;
      markersLayerRef.current = null;
      routeLayerRef.current = null;
    };
  }, []);

  // 2. Switch map tile layers (Street / OSM / Satellite)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }
    if (labelsLayerRef.current) {
      map.removeLayer(labelsLayerRef.current);
      labelsLayerRef.current = null;
    }

    const cfg = TILE_LAYERS[tileMode];
    const baseLayer = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: 18,
    }).addTo(map);
    baseLayer.bringToBack();
    tileLayerRef.current = baseLayer;

    if (cfg.labelsUrl) {
      const labels = L.tileLayer(cfg.labelsUrl, {
        maxZoom: 18,
        pane: "overlayPane",
      }).addTo(map);
      labelsLayerRef.current = labels;
    }
  }, [tileMode]);

  // 3. Apply region viewport changes
  const applyRegionViewport = (mode: RegionPresetId) => {
    const map = mapRef.current;
    if (!map) return;

    if (mode === "india") {
      map.flyToBounds(
        [
          [6.8, 68.1],
          [35.6, 97.4],
        ],
        { padding: [24, 24], duration: 0.7 }
      );
      return;
    }

    if (mode === "karnataka") {
      map.flyToBounds(
        [
          [11.4, 73.8],
          [18.5, 78.6],
        ],
        { padding: [28, 28], duration: 0.6 }
      );
      return;
    }

    if (mode === "coastal") {
      map.flyToBounds(
        [
          [12.2, 74.0],
          [15.1, 75.9],
        ],
        { padding: [30, 30], duration: 0.6 }
      );
      return;
    }

    // "fit"
    if (mappedStops.length === 0) {
      map.flyTo([13.3409, 74.7421], 8, { duration: 0.5 });
    } else if (mappedStops.length === 1) {
      map.flyTo([mappedStops[0].stop.lat!, mappedStops[0].stop.lng!], 10, {
        duration: 0.5,
      });
    } else {
      const bounds = L.latLngBounds(
        mappedStops.map((m) => [m.stop.lat!, m.stop.lng!] as [number, number])
      );
      map.flyToBounds(bounds, { padding: [55, 55], maxZoom: 11, duration: 0.6 });
    }
  };

  useEffect(() => {
    if (regionMode === "fit") {
      applyRegionViewport("fit");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mappedStops.length, regionMode]);

  const handleSelectRegion = (mode: RegionPresetId) => {
    setRegionMode(mode);
    applyRegionViewport(mode);
  };

  // 4. Fetch real driving route geometry via OSRM (with fallback)
  useEffect(() => {
    if (mappedStops.length < 2) {
      const clearTimer = setTimeout(() => {
        setRoadGeoCoords(null);
        callbacksRef.current.onLiveMetricsChange?.(null);
      }, 0);
      return () => clearTimeout(clearTimer);
    }

    const ordered = isRoundTrip
      ? [...mappedStops, mappedStops[0]]
      : mappedStops;

    const coordParam = ordered
      .map((m) => `${m.stop.lng!.toFixed(5)},${m.stop.lat!.toFixed(5)}`)
      .join(";");

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsFetchingRoute(true);
      try {
        const res = await fetch(
          `https://router.project-osrm.org/route/v1/driving/${coordParam}?overview=full&geometries=geojson`,
          { signal: controller.signal }
        );
        if (!res.ok) throw new Error("OSRM unavailable");
        const json = await res.json();
        const route = json?.routes?.[0];
        if (route?.geometry?.coordinates?.length) {
          const latLngs: [number, number][] = route.geometry.coordinates.map(
            ([lng, lat]: [number, number]) => [lat, lng]
          );
          setRoadGeoCoords(latLngs);
          const distKm = Math.max(1, Math.round(route.distance / 1000));
          const mins = Math.max(10, Math.round(route.duration / 60));
          callbacksRef.current.onLiveMetricsChange?.({
            distanceKm: distKm,
            durationLabel: formatDuration(mins),
            source: "osrm",
          });
        } else {
          setRoadGeoCoords(null);
          callbacksRef.current.onLiveMetricsChange?.(null);
        }
      } catch (err) {
        if ((err as Error)?.name !== "AbortError") {
          setRoadGeoCoords(null);
          callbacksRef.current.onLiveMetricsChange?.(null);
        }
      } finally {
        setIsFetchingRoute(false);
      }
    }, 280);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [mappedStops, isRoundTrip]);

  // 5. Render route polylines & interactive markers onto Leaflet LayerGroups
  useEffect(() => {
    const routeGroup = routeLayerRef.current;
    const markersGroup = markersLayerRef.current;
    if (!routeGroup || !markersGroup) return;

    routeGroup.clearLayers();
    markersGroup.clearLayers();

    // Draw driving polyline (OSRM real road polyline if available, else clean dashed highway connector)
    if (roadGeoCoords && roadGeoCoords.length > 1) {
      L.polyline(roadGeoCoords, {
        color: "#14120F",
        weight: 6.5,
        opacity: 0.85,
        lineJoin: "round",
      }).addTo(routeGroup);

      L.polyline(roadGeoCoords, {
        color: "#C9A227",
        weight: 3.5,
        opacity: 0.95,
        lineJoin: "round",
      }).addTo(routeGroup);
    } else if (mappedStops.length >= 2) {
      const outboundLatLngs = mappedStops.map(
        (m) => [m.stop.lat!, m.stop.lng!] as [number, number]
      );
      L.polyline(outboundLatLngs, {
        color: "#14120F",
        weight: 5,
        opacity: 0.75,
      }).addTo(routeGroup);
      L.polyline(outboundLatLngs, {
        color: "#C9A227",
        weight: 3,
        opacity: 0.95,
      }).addTo(routeGroup);

      if (isRoundTrip) {
        L.polyline(
          [
            [mappedStops[mappedStops.length - 1].stop.lat!, mappedStops[mappedStops.length - 1].stop.lng!],
            [mappedStops[0].stop.lat!, mappedStops[0].stop.lng!],
          ],
          {
            color: "#1F4C4C",
            weight: 3,
            dashArray: "7 7",
            opacity: 0.9,
          }
        ).addTo(routeGroup);
      }
    }

    const selectedIds = new Set(stops.map((s) => s.destinationId).filter(Boolean));

    // Render unselected catalog & India landmarks as clickable pins
    const candidatePlaces: {
      id: string;
      shortName: string;
      regionLabel: string;
      lat: number;
      lng: number;
      kind: "dest" | "india";
    }[] = [];

    for (const d of TRIP_DESTINATIONS) {
      if (!selectedIds.has(d.id)) {
        candidatePlaces.push({
          id: d.id,
          shortName: d.shortName,
          regionLabel: d.regionLabel,
          lat: d.lat,
          lng: d.lng,
          kind: "dest",
        });
      }
    }

    // Show India-wide hubs when zoomed out or across Karnataka/India
    const indiaPinsToShow =
      mapZoom <= 6
        ? SEARCHABLE_INDIA_PLACES.filter((p) =>
            [
              "mumbai",
              "pune",
              "new-delhi",
              "jaipur",
              "varanasi",
              "ahmedabad",
              "kolkata",
              "hyderabad",
              "chennai",
              "tirupati",
              "kochi",
              "kanyakumari",
              "ooty",
              "shirdi",
            ].includes(p.id)
          )
        : SEARCHABLE_INDIA_PLACES;

    for (const p of indiaPinsToShow) {
      if (!selectedIds.has(p.id)) {
        candidatePlaces.push({
          id: p.id,
          shortName: p.shortName,
          regionLabel: p.regionLabel,
          lat: p.lat,
          lng: p.lng,
          kind: "india",
        });
      }
    }

    for (const place of candidatePlaces) {
      const icon = L.divIcon({
        className: "rv-unselected-pin",
        html: `<div style="display:flex;align-items:center;gap:4px;transform:translate(-6px,-6px);cursor:pointer;">
          <span style="width:12px;height:12px;border-radius:9999px;background:#14120F;border:2px solid ${
            place.kind === "dest" ? "#C9A227" : "#2E6B6B"
          };box-shadow:0 2px 6px rgba(0,0,0,0.45);display:block;"></span>
          ${
            mapZoom >= 7 || place.kind === "india"
              ? `<span style="background:rgba(20,18,15,0.88);color:#F6F3EC;border:1px solid rgba(176,141,63,0.45);padding:1px 6px;border-radius:4px;font-size:10px;font-weight:600;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.35);">${escapeHtml(
                  place.shortName
                )}</span>`
              : ""
          }
        </div>`,
        iconSize: [14, 14],
        iconAnchor: [7, 7],
      });

      const marker = L.marker([place.lat, place.lng], { icon });
      marker.bindTooltip(`Click to add <strong>${escapeHtml(place.shortName)}</strong> (${escapeHtml(place.regionLabel)})`, {
        direction: "top",
        offset: [0, -8],
      });
      marker.on("click", (e) => {
        L.DomEvent.stopPropagation(e);
        if (place.kind === "dest") {
          const dest = TRIP_DESTINATIONS.find((d) => d.id === place.id);
          if (dest) callbacksRef.current.onAddDestination(dest);
        } else {
          const item = SEARCHABLE_INDIA_PLACES.find((x) => x.id === place.id);
          if (item) {
            callbacksRef.current.onAddPlaceStop(
              searchablePlaceToStop(item, `map-${Date.now()}-${clickSeqRef.current++}`)
            );
          }
        }
      });
      marker.addTo(markersGroup);
    }

    // Render active numbered route stops on top
    for (const { stop, orderNumber } of mappedStops) {
      const isStart = orderNumber === 1;
      const badgeBg = isStart ? "#1F4C4C" : "#14120F";
      const icon = L.divIcon({
        className: "rv-active-pin",
        html: `<div style="display:flex;align-items:center;gap:5px;transform:translate(-13px,-13px);cursor:pointer;">
          <span style="width:26px;height:26px;border-radius:9999px;background:${badgeBg};color:#E0C068;border:2.5px solid #E0C068;box-shadow:0 4px 12px rgba(0,0,0,0.55);display:flex;align-items:center;justify-content:center;font-family:monospace;font-size:11px;font-weight:800;">${orderNumber}</span>
          <span style="background:#14120F;color:#F6F3EC;border:1.5px solid #B08D3F;padding:2px 8px;border-radius:6px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,0.45);">${
            isStart ? "START · " : ""
          }${escapeHtml(stop.shortName)}</span>
        </div>`,
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      });

      const marker = L.marker([stop.lat!, stop.lng!], { icon, zIndexOffset: 500 });
      marker.on("click", (e) => {
        L.DomEvent.stopPropagation(e);
        setInspectedStopUid(stop.uid);
      });
      marker.addTo(markersGroup);
    }
  }, [mappedStops, stops, isRoundTrip, roadGeoCoords, mapZoom]);

  const inspectedStop =
    stops.find((s) => s.uid === inspectedStopUid) ??
    stops[stops.length - 1] ??
    null;

  const googleMapsUrl = buildGoogleMapsRouteUrl(stops, isRoundTrip);

  return (
    <div className="relative isolate z-10 bg-[#14120F] text-[#F6F3EC] border-2 border-[#B08D3F]/70 rounded-2xl overflow-hidden shadow-2xl">
      {/* Top Interactive Map Controls Bar */}
      <div className="px-4 sm:px-6 py-3.5 bg-[#181510] border-b border-[#383229] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#C9A227]" />
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#E0C068]">
              Interactive India Route Map
            </span>
          </div>

          {/* Click-to-Add Anywhere Toggle */}
          <button
            type="button"
            onClick={() => setClickToAddEnabled((v) => !v)}
            className={`px-2.5 py-1 rounded-full font-mono text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
              clickToAddEnabled
                ? "bg-[#1F4C4C] text-[#F6F3EC] border-[#2E6B6B]"
                : "bg-[#14120F] text-[#F6F3EC]/65 border-[#383229]"
            }`}
            title="When enabled, clicking anywhere on the map adds that location as a stop"
          >
            <MousePointerClick className="w-3 h-3 text-[#E0C068]" />
            <span>Tap Map to Add Stops: {clickToAddEnabled ? "ON" : "OFF"}</span>
          </button>
        </div>

        {/* Region Presets + Layer Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 bg-[#14120F] border border-[#383229] rounded-lg p-0.5 font-mono text-[10px]">
            {(
              [
                { id: "fit", label: "Fit Route" },
                { id: "coastal", label: "Coastal" },
                { id: "karnataka", label: "Karnataka" },
                { id: "india", label: "Full India" },
              ] as const
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => handleSelectRegion(mode.id)}
                className={`px-2.5 py-1 rounded uppercase tracking-wider transition-colors cursor-pointer ${
                  regionMode === mode.id
                    ? "bg-[#B08D3F] text-[#14120F] font-bold"
                    : "text-[#F6F3EC]/75 hover:text-white"
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 bg-[#14120F] border border-[#383229] rounded-lg p-0.5 font-mono text-[10px]">
            <Layers className="w-3 h-3 text-[#B08D3F] ml-1.5 mr-0.5 hidden sm:block" />
            {(Object.keys(TILE_LAYERS) as TileLayerId[]).map((layerId) => (
              <button
                key={layerId}
                type="button"
                onClick={() => setTileMode(layerId)}
                className={`px-2 py-1 rounded uppercase tracking-wider transition-colors cursor-pointer ${
                  tileMode === layerId
                    ? "bg-[#1F4C4C] text-[#F6F3EC] font-bold"
                    : "text-[#F6F3EC]/70 hover:text-white"
                }`}
              >
                {TILE_LAYERS[layerId].label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Full-Width Leaflet Map Canvas */}
      <div className="relative w-full h-[380px] sm:h-[460px] lg:h-[520px] bg-[#1C1914]">
        <div ref={mapDivRef} className="w-full h-full z-0" />

        {/* Status Indicator Pill (Resolving Click / Routing) */}
        {(isResolvingClick || isFetchingRoute) && (
          <div className="absolute top-3 left-3 z-[400] px-3 py-1.5 rounded-full bg-[#14120F]/90 border border-[#B08D3F] text-[11px] font-mono text-[#E0C068] flex items-center gap-2 shadow-lg backdrop-blur-sm">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C9A227]" />
            <span>
              {isResolvingClick ? "Adding clicked location..." : "Calculating road route..."}
            </span>
          </div>
        )}
      </div>

      {/* Bottom Interactive Map Footer & Inspected Stop Bar */}
      <div className="px-4 sm:px-6 py-3 bg-[#181510] border-t border-[#383229] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {inspectedStop?.imageSrc ? (
            <div className="relative w-11 h-11 rounded-lg overflow-hidden border border-[#B08D3F]/60 shrink-0">
              <Image
                src={inspectedStop.imageSrc}
                alt={inspectedStop.imageAlt || inspectedStop.name}
                fill
                sizes="44px"
                className="object-cover"
              />
            </div>
          ) : (
            <div className="w-11 h-11 rounded-lg bg-[#14120F] border border-[#383229] flex items-center justify-center shrink-0">
              <MapPin className="w-5 h-5 text-[#C9A227]" />
            </div>
          )}

          <div className="min-w-0">
            <div className="font-mono text-[10px] text-[#C9A227] uppercase tracking-wider truncate">
              {inspectedStop ? inspectedStop.regionLabel : "Route Preview"}
            </div>
            <div className="font-display text-sm sm:text-base font-bold text-[#F6F3EC] truncate">
              {inspectedStop ? inspectedStop.name : "Select or click any place on the map"}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-mono shrink-0">
          {isRoundTrip && mappedStops.length >= 2 && (
            <span className="inline-flex items-center gap-1 text-[#4DA3A3]">
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Round Trip</span>
            </span>
          )}

          {summary.mappedLegCount > 0 && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#14120F] border border-[#383229] text-[#E0C068]">
              <Navigation className="w-3.5 h-3.5 text-[#C9A227]" />
              <span>
                ~{summary.totalMappedDistanceKm} km · ~{summary.totalDurationLabel}
              </span>
            </span>
          )}

          {inspectedStop && stops.length > 1 && (
            <button
              type="button"
              onClick={() => onRemoveStop(inspectedStop.uid)}
              className="p-2 rounded-lg bg-[#14120F] border border-[#383229] hover:border-red-400/60 text-[#F6F3EC]/70 hover:text-red-300 transition-colors cursor-pointer"
              title={`Remove ${inspectedStop.shortName}`}
              aria-label={`Remove ${inspectedStop.shortName}`}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}

          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#14120F] hover:bg-[#B08D3F] text-[#E0C068] hover:text-[#14120F] border border-[#B08D3F] font-bold transition-colors whitespace-nowrap"
          >
            <span>Open in Google Maps</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
}
