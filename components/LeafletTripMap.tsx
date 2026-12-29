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
  buildMappedRouteKey,
  searchablePlaceToStop,
  formatDuration,
  type ItineraryStop,
  type ItinerarySummary,
  type TripDestination,
} from "@/lib/trip-planner";

export interface LiveRouteLeg {
  distanceKm: number;
  durationMinutes: number;
  durationLabel: string;
}

export interface LiveRouteMetrics {
  routeKey: string;
  distanceKm: number;
  durationMinutes: number;
  durationLabel: string;
  legs: LiveRouteLeg[];
  source: "osrm" | "estimated";
}

interface LeafletTripMapProps {
  stops: ItineraryStop[];
  isRoundTrip: boolean;
  summary: ItinerarySummary;
  resetTrigger?: number;
  onAddDestination: (dest: TripDestination) => void;
  onAddPlaceStop: (stop: ItineraryStop) => void;
  onRemoveStop: (uid: string) => void;
  onLiveMetricsChange?: (metrics: LiveRouteMetrics | null) => void;
}

type TileLayerId = "street" | "topo" | "satellite";
type RegionPresetId = "fit" | "coastal" | "karnataka" | "india";

const TILE_LAYERS: Record<
  TileLayerId,
  {
    label: string;
    shortLabel: string;
    url: string;
    attribution: string;
    overlayUrls?: string[];
  }
> = {
  street: {
    label: "Street Map",
    shortLabel: "Street",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
    attribution: "&copy; Esri, HERE, Garmin, OpenStreetMap contributors",
  },
  topo: {
    label: "Terrain & Roads",
    shortLabel: "Terrain",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}",
    attribution: "&copy; Esri, USGS, NOAA",
  },
  satellite: {
    label: "Satellite",
    shortLabel: "Satellite",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    overlayUrls: [
      "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
      "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}",
    ],
    attribution: "&copy; Esri, Maxar, Earthstar Geographics",
  },
};

const FALLBACK_TILE_URL = "https://a.tile.opentopomap.org/{z}/{x}/{y}.png";

const MAJOR_INDIA_HUB_IDS = new Set([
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
  "bengaluru",
  "goa",
]);

interface ScreenBox {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

function boxesOverlap(a: ScreenBox, b: ScreenBox): boolean {
  return !(a.x2 < b.x1 || a.x1 > b.x2 || a.y2 < b.y1 || a.y1 > b.y2);
}

async function reverseGeocodeIndia(
  lat: number,
  lng: number
): Promise<{ label: string; region: string } | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3200);
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=12`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (res.ok) {
      const data = await res.json();
      const addr = data?.address || {};
      const primary =
        addr.city || addr.town || addr.village || addr.suburb || addr.county || data?.name;
      const state = addr.state || "India";
      if (primary) {
        return {
          label: String(primary),
          region: addr.state_district ? `${addr.state_district}, ${state}` : state,
        };
      }
    }
  } catch {
    // Fallback to Photon geocoder below
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3200);
    const res = await fetch(
      `https://photon.komoot.io/reverse?lat=${lat}&lon=${lng}`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (res.ok) {
      const data = await res.json();
      const props = data?.features?.[0]?.properties;
      const primary = props?.city || props?.name || props?.county;
      if (primary) {
        const region = [props?.county !== primary ? props?.county : "", props?.state]
          .filter(Boolean)
          .join(", ");
        return {
          label: String(primary),
          region: region || "India",
        };
      }
    }
  } catch {
    // Fallback to coordinates gracefully
  }

  return null;
}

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
  resetTrigger = 0,
  onAddDestination,
  onAddPlaceStop,
  onRemoveStop,
  onLiveMetricsChange,
}: LeafletTripMapProps) {
  const mapDivRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const overlayLayersRef = useRef<L.TileLayer[]>([]);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const clickSeqRef = useRef(1);
  const tileFallbackAppliedRef = useRef(false);

  const [tileMode, setTileMode] = useState<TileLayerId>("street");
  const [regionState, setRegionState] = useState<{ mode: RegionPresetId; trigger: number }>({
    mode: "fit",
    trigger: 0,
  });
  const regionMode: RegionPresetId =
    regionState.trigger === resetTrigger ? regionState.mode : "fit";
  const [clickToAddEnabled, setClickToAddEnabled] = useState(true);
  const [isResolvingClick, setIsResolvingClick] = useState(false);
  const [isFetchingRoute, setIsFetchingRoute] = useState(false);
  const [mapZoom, setMapZoom] = useState(7);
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
      center: [13.8, 75.6],
      zoom: 7,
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
        const resolved = await reverseGeocodeIndia(lat, lng);
        if (resolved) {
          label = resolved.label;
          region = resolved.region;
        }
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

    // Keep Leaflet viewport Crisp when split grid columns resize on breakpoint changes
    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => {
        map.invalidateSize({ animate: false });
      });
      resizeObserver.observe(mapDivRef.current);
    }

    return () => {
      resizeObserver?.disconnect();
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      overlayLayersRef.current = [];
      markersLayerRef.current = null;
      routeLayerRef.current = null;
    };
  }, []);

  // 2. Switch map tile layers (keyless Esri Street / Topo / Satellite + Reference Overlays)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }
    for (const overlay of overlayLayersRef.current) {
      map.removeLayer(overlay);
    }
    overlayLayersRef.current = [];
    tileFallbackAppliedRef.current = false;

    const cfg = TILE_LAYERS[tileMode];
    let errorCount = 0;

    const baseLayer = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: 18,
    });

    baseLayer.on("tileerror", () => {
      errorCount += 1;
      if (
        errorCount >= 4 &&
        !tileFallbackAppliedRef.current &&
        tileMode !== "satellite"
      ) {
        tileFallbackAppliedRef.current = true;
        baseLayer.setUrl(FALLBACK_TILE_URL);
      }
    });

    baseLayer.addTo(map);
    baseLayer.bringToBack();
    tileLayerRef.current = baseLayer;

    if (cfg.overlayUrls?.length) {
      for (const overlayUrl of cfg.overlayUrls) {
        const overlay = L.tileLayer(overlayUrl, {
          maxZoom: 18,
          pane: "overlayPane",
        }).addTo(map);
        overlayLayersRef.current.push(overlay);
      }
    }
  }, [tileMode]);

  // 3. Apply region viewport changes
  const applyRegionViewport = (mode: RegionPresetId) => {
    const map = mapRef.current;
    if (!map) return;
    map.invalidateSize({ animate: false });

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
      map.flyTo([13.8, 75.6], 7, { duration: 0.45 });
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

  // Toggle tap cursor class on Leaflet's container without replacing DOM className via JSX
  useEffect(() => {
    const container = mapRef.current?.getContainer();
    if (container) {
      container.classList.toggle("rv-map-tap-mode", clickToAddEnabled);
    }
  }, [clickToAddEnabled]);

  // Reset map viewport cleanly when caller triggers a full reset (no setState in effect)
  useEffect(() => {
    if (resetTrigger === 0) return;
    mapRef.current?.flyTo([13.8, 75.6], 7, { duration: 0.45 });
  }, [resetTrigger]);

  const mappedCoordsKey = useMemo(
    () =>
      mappedStops
        .map((m) => `${m.stop.lat!.toFixed(4)},${m.stop.lng!.toFixed(4)}`)
        .join("|"),
    [mappedStops]
  );

  useEffect(() => {
    if (regionMode === "fit") {
      applyRegionViewport("fit");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mappedCoordsKey, regionMode]);

  const handleSelectRegion = (mode: RegionPresetId) => {
    setRegionState({ mode, trigger: resetTrigger });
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

    const routeKey = buildMappedRouteKey(
      mappedStops.map((m) => m.stop),
      isRoundTrip
    );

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
          const rawLegs: { distance?: number; duration?: number }[] = Array.isArray(route.legs)
            ? route.legs
            : [];
          const legs: LiveRouteLeg[] =
            rawLegs.length === ordered.length - 1
              ? rawLegs.map((leg) => {
                  const distanceKm = Math.max(1, Math.round((leg.distance ?? 0) / 1000));
                  const durationMinutes = Math.max(1, Math.round((leg.duration ?? 0) / 60));
                  return {
                    distanceKm,
                    durationMinutes,
                    durationLabel: formatDuration(durationMinutes),
                  };
                })
              : [];
          const distKm =
            legs.length > 0
              ? legs.reduce((acc, l) => acc + l.distanceKm, 0)
              : Math.max(1, Math.round(route.distance / 1000));
          const mins =
            legs.length > 0
              ? legs.reduce((acc, l) => acc + l.durationMinutes, 0)
              : Math.max(1, Math.round(route.duration / 60));
          callbacksRef.current.onLiveMetricsChange?.({
            routeKey,
            distanceKm: distKm,
            durationMinutes: mins,
            durationLabel: formatDuration(mins),
            legs,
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

    const map = mapRef.current;
    const selectedIds = new Set(stops.map((s) => s.destinationId).filter(Boolean));
    const occupiedLabelBoxes: ScreenBox[] = [];

    // Pass 2 list built early so label collision checks can avoid drawing labels over nearby pin dots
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

    const indiaPinsToShow =
      mapZoom <= 6
        ? SEARCHABLE_INDIA_PLACES.filter((p) => MAJOR_INDIA_HUB_IDS.has(p.id))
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

    const candidateDotBoxes = candidatePlaces.map((c) => {
      const dotPt = map ? map.project([c.lat, c.lng], mapZoom) : null;
      return {
        id: c.id,
        dotBox: dotPt
          ? { x1: dotPt.x - 10, y1: dotPt.y - 10, x2: dotPt.x + 10, y2: dotPt.y + 10 }
          : null,
      };
    });

    // Helper to check & reserve screen-space label bounding boxes so neither labels nor pin dots collide
    const tryReserveLabelBox = (
      id: string,
      lat: number,
      lng: number,
      text: string,
      isActiveStop = false
    ): boolean => {
      if (!map) return false;
      const pt = map.project([lat, lng], mapZoom);
      const width = Math.min(185, text.length * 7 + (isActiveStop ? 50 : 28));
      const height = isActiveStop ? 28 : 22;
      const box: ScreenBox = {
        x1: pt.x - (isActiveStop ? 14 : 6),
        y1: pt.y - height / 2 - 4,
        x2: pt.x + width + 8,
        y2: pt.y + height / 2 + 4,
      };

      const collidesWithLabels = occupiedLabelBoxes.some((other) => boxesOverlap(box, other));
      const collidesWithOtherDot = candidateDotBoxes.some(
        (other) => other.id !== id && other.dotBox && boxesOverlap(box, other.dotBox)
      );

      if (!isActiveStop && (collidesWithLabels || collidesWithOtherDot)) {
        return false;
      }
      occupiedLabelBoxes.push(box);
      return true;
    };

    // Pass 1: Render active numbered route stops first and reserve their screen boxes
    for (const { stop, orderNumber } of mappedStops) {
      const isStart = orderNumber === 1;
      const badgeBg = isStart ? "#1F4C4C" : "#14120F";
      const displayText = `${isStart ? "START · " : ""}${stop.shortName}`;
      tryReserveLabelBox(stop.destinationId || stop.uid, stop.lat!, stop.lng!, displayText, true);

      const icon = L.divIcon({
        className: "rv-active-pin",
        html: `<div style="display:flex;align-items:center;gap:5px;transform:translate(-13px,-13px);cursor:pointer;">
          <span style="width:26px;height:26px;border-radius:9999px;background:${badgeBg};color:#E0C068;border:2.5px solid #E0C068;box-shadow:0 4px 12px rgba(0,0,0,0.55);display:flex;align-items:center;justify-content:center;font-family:monospace;font-size:11px;font-weight:800;flex-shrink:0;">${orderNumber}</span>
          <span style="background:#14120F;color:#F6F3EC;border:1.5px solid #B08D3F;padding:2px 8px;border-radius:6px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,0.45);">${escapeHtml(
            displayText
          )}</span>
        </div>`,
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      });

      const marker = L.marker([stop.lat!, stop.lng!], { icon, zIndexOffset: 500 });
      marker.bindTooltip(
        `<strong>${escapeHtml(stop.shortName)}</strong> — click again to remove`,
        {
          direction: "top",
          offset: [0, -14],
        }
      );
      marker.on("click", (e) => {
        L.DomEvent.stopPropagation(e);
        callbacksRef.current.onRemoveStop(stop.uid);
      });
      marker.addTo(markersGroup);
    }

    for (const place of candidatePlaces) {
      const wantsLabel =
        mapZoom >= 8 || (mapZoom <= 7 && MAJOR_INDIA_HUB_IDS.has(place.id));
      const showLabel =
        wantsLabel &&
        tryReserveLabelBox(place.id, place.lat, place.lng, place.shortName, false);

      const icon = L.divIcon({
        className: "rv-unselected-pin",
        html: `<div style="display:flex;align-items:center;gap:4px;transform:translate(-6px,-6px);cursor:pointer;">
          <span style="width:12px;height:12px;border-radius:9999px;background:#14120F;border:2px solid ${
            place.kind === "dest" ? "#C9A227" : "#2E6B6B"
          };box-shadow:0 2px 6px rgba(0,0,0,0.45);display:block;flex-shrink:0;"></span>
          ${
            showLabel
              ? `<span style="background:rgba(20,18,15,0.92);color:#F6F3EC;border:1px solid rgba(176,141,63,0.5);padding:1px 6px;border-radius:4px;font-size:10px;font-weight:600;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.35);">${escapeHtml(
                  place.shortName
                )}</span>`
              : ""
          }
        </div>`,
        iconSize: [14, 14],
        iconAnchor: [7, 7],
      });

      const marker = L.marker([place.lat, place.lng], {
        icon,
        zIndexOffset: showLabel ? 220 : 20,
      });
      marker.bindTooltip(
        `Click to add <strong>${escapeHtml(place.shortName)}</strong> (${escapeHtml(
          place.regionLabel
        )})`,
        {
          direction: "top",
          offset: [0, -8],
        }
      );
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
  }, [mappedStops, stops, isRoundTrip, roadGeoCoords, mapZoom]);

  const inspectedStop = stops[stops.length - 1] ?? null;

  const googleMapsUrl = buildGoogleMapsRouteUrl(stops, isRoundTrip);

  return (
    <div className="relative isolate z-10 liquid-glass-dark text-[#F6F3EC] border-2 border-[#B08D3F]/75 rounded-2xl overflow-hidden">
      {/* Top Interactive Map Controls Bar */}
      <div className="px-4 py-3 bg-[#14120F]/55 backdrop-blur-md border-b border-white/10 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#C9A227] shrink-0" />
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
            <span>Tap Map: {clickToAddEnabled ? "ON" : "OFF"}</span>
          </button>
        </div>

        {/* Region Presets + Layer Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1 bg-[#14120F]/80 border border-[#383229] rounded-lg p-0.5 font-mono text-[10px]">
            {(
              [
                { id: "fit", label: "Fit Route" },
                { id: "coastal", label: "Coastal" },
                { id: "karnataka", label: "Karnataka" },
                { id: "india", label: "India" },
              ] as const
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => handleSelectRegion(mode.id)}
                className={`px-2 py-1 rounded uppercase tracking-wider transition-colors cursor-pointer ${
                  regionMode === mode.id
                    ? "bg-[#B08D3F] text-[#14120F] font-bold"
                    : "text-[#F6F3EC]/75 hover:text-white"
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 bg-[#14120F]/80 border border-[#383229] rounded-lg p-0.5 font-mono text-[10px]">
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
                {TILE_LAYERS[layerId].shortLabel}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Interactive Leaflet Map Canvas */}
      <div className="relative w-full h-[380px] sm:h-[440px] lg:h-[520px] bg-[#1C1914]">
        {/* Keep static className on Leaflet root container so React never overwrites Leaflet's .leaflet-container classes */}
        <div ref={mapDivRef} className="w-full h-full z-0" />

        {/* Quick Instruction Pill when route has 0 or 1 stop */}
        {!isResolvingClick && !isFetchingRoute && stops.length <= 1 && (
          <div className="pointer-events-none absolute top-3 left-3 z-[400] px-3 py-1.5 rounded-full bg-[#14120F]/90 backdrop-blur-md border border-[#B08D3F]/65 text-[10px] font-mono text-[#E0C068] shadow-md max-w-[85%] truncate">
            {clickToAddEnabled
              ? stops.length === 0
                ? "Click any pin or tap map to start your trip"
                : "Tap any pin or map spot to add next stop"
              : "Tap map is paused — click pins or search on left"}
          </div>
        )}

        {/* Status Indicator Pill (Resolving Click / Routing) */}
        {(isResolvingClick || isFetchingRoute) && (
          <div className="absolute top-3 left-3 z-[400] px-3 py-1.5 rounded-full bg-[#14120F]/90 backdrop-blur-md border border-[#B08D3F]/80 text-[11px] font-mono text-[#E0C068] flex items-center gap-2 shadow-md">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C9A227]" />
            <span>
              {isResolvingClick ? "Adding clicked location..." : "Calculating road route..."}
            </span>
          </div>
        )}
      </div>

      {/* Bottom Interactive Map Footer & Inspected Stop Bar (Clean 2-row layout, zero collisions) */}
      <div className="px-4 py-3 bg-[#14120F]/70 backdrop-blur-md border-t border-white/10 space-y-2.5">
        {/* Row 1: Inspected Stop Title + Remove Action */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            {inspectedStop?.imageSrc ? (
              <div className="relative w-10 h-10 rounded-lg overflow-hidden border border-[#B08D3F]/60 shrink-0">
                <Image
                  src={inspectedStop.imageSrc}
                  alt={inspectedStop.imageAlt || inspectedStop.name}
                  fill
                  sizes="40px"
                  className="object-cover"
                />
              </div>
            ) : (
              <div className="w-10 h-10 rounded-lg bg-[#14120F] border border-[#383229] flex items-center justify-center shrink-0">
                <MapPin className="w-4 h-4 text-[#C9A227]" />
              </div>
            )}

            <div className="min-w-0 flex-1">
              <div className="font-mono text-[10px] text-[#C9A227] uppercase tracking-wider truncate">
                {inspectedStop ? inspectedStop.regionLabel : "RAW MAP CANVAS"}
              </div>
              <div className="font-display text-sm sm:text-base font-bold text-[#F6F3EC] truncate">
                {inspectedStop
                  ? inspectedStop.name
                  : "No stops yet — click a pin or tap map to start"}
              </div>
            </div>
          </div>

          {inspectedStop && (
            <button
              type="button"
              onClick={() => onRemoveStop(inspectedStop.uid)}
              className="p-2 rounded-lg liquid-glass-pill text-[#F6F3EC]/85 hover:text-white hover:border-red-400/80 transition-colors cursor-pointer shrink-0"
              title={`Remove ${inspectedStop.shortName}`}
              aria-label={`Remove ${inspectedStop.shortName}`}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Row 2: Route Meta Pills + Google Maps Link */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono pt-0.5 border-t border-white/[0.06]">
          <div className="flex flex-wrap items-center gap-2">
            {mappedStops.length >= 2 && isRoundTrip && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#1F4C4C]/35 border border-[#2E6B6B]/60 text-[#7AD1D1]">
                <RotateCcw className="w-3 h-3" />
                <span>Round Trip</span>
              </span>
            )}

            {summary.mappedLegCount > 0 ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full liquid-glass-pill text-[#E0C068]">
                <Navigation className="w-3.5 h-3.5 text-[#C9A227]" />
                <span>
                  ~{summary.totalMappedDistanceKm} km · ~{summary.totalDurationLabel}
                </span>
              </span>
            ) : (
              <span className="text-[11px] text-[#F6F3EC]/60">
                {stops.length === 0
                  ? "Select pickup & destinations to preview route"
                  : `${stops.length} stop selected — add another to calculate distance`}
              </span>
            )}
          </div>

          {stops.length > 0 && (
            <a
              href={googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full liquid-glass-pill text-[#F6F3EC] hover:text-white border-[#B08D3F]/75 font-bold transition-all whitespace-nowrap"
            >
              <span>Open in Google Maps</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
