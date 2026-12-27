"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";

export type LiquidGlassTint = "obsidian" | "paper" | "brass" | "clear";

export interface LiquidGlassProps {
  children: React.ReactNode;
  className?: string;
  /** Corner radius in px (default 20; use 999 for pills) */
  radius?: number;
  /** Width of curved bevel refraction rim in px (default 14) */
  bevelDepth?: number;
  /** Optical displacement refraction strength (default 34) */
  scale?: number;
  /** Chromatic edge aberration spread in px (default 2; 0 disables) */
  aberration?: number;
  /** Frosted backdrop blur in px (default 14) */
  frost?: number;
  /** Surface color mood tailored to RV Tours & Travels palette */
  tint?: LiquidGlassTint;
  /** Interactive hover sheen lift */
  interactive?: boolean;
}

const TINT_STYLES: Record<
  LiquidGlassTint,
  { background: string; border: string; shadow: string }
> = {
  obsidian: {
    background:
      "linear-gradient(145deg, rgba(26, 22, 17, 0.80) 0%, rgba(16, 14, 11, 0.72) 100%)",
    border: "1px solid rgba(224, 192, 104, 0.34)",
    shadow:
      "0 18px 46px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.2), inset 0 -1px 0 rgba(176, 141, 63, 0.18)",
  },
  paper: {
    background:
      "linear-gradient(145deg, rgba(252, 249, 242, 0.82) 0%, rgba(239, 234, 224, 0.70) 100%)",
    border: "1px solid rgba(176, 141, 63, 0.36)",
    shadow:
      "0 14px 36px rgba(20, 18, 15, 0.09), inset 0 1.5px 0 rgba(255, 255, 255, 0.9), inset 0 -1px 0 rgba(176, 141, 63, 0.2)",
  },
  brass: {
    background:
      "linear-gradient(145deg, rgba(224, 192, 104, 0.24) 0%, rgba(176, 141, 63, 0.12) 100%)",
    border: "1px solid rgba(224, 192, 104, 0.55)",
    shadow:
      "0 12px 30px rgba(176, 141, 63, 0.22), inset 0 1px 0 rgba(255, 248, 225, 0.42)",
  },
  clear: {
    background:
      "linear-gradient(180deg, rgba(255, 255, 255, 0.12) 0%, rgba(255, 255, 255, 0.04) 100%)",
    border: "1px solid rgba(255, 255, 255, 0.22)",
    shadow:
      "0 10px 30px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.28), inset 0 -1px 0 rgba(0, 0, 0, 0.18)",
  },
};

function buildBevelDisplacementDataUri(
  width: number,
  height: number,
  radius: number,
  bevelDepth: number
): string {
  const w = Math.max(40, Math.round(width));
  const h = Math.max(40, Math.round(height));
  const r = Math.min(radius, Math.floor(Math.min(w, h) / 2));
  const inset = Math.max(4, Math.min(bevelDepth, Math.floor(Math.min(w, h) / 3)));
  const innerW = Math.max(4, w - inset * 2);
  const innerH = Math.max(4, h - inset * 2);
  const innerR = Math.max(0, r - inset);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
    <defs>
      <linearGradient id="gx" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#000080"/>
        <stop offset="100%" stop-color="#FF0080"/>
      </linearGradient>
      <linearGradient id="gy" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="#000080"/>
        <stop offset="100%" stop-color="#00FF80"/>
      </linearGradient>
      <filter id="b" x="-10%" y="-10%" width="120%" height="120%">
        <feGaussianBlur stdDeviation="${Math.max(2, Math.round(inset * 0.45))}"/>
      </filter>
    </defs>
    <rect x="0" y="0" width="${w}" height="${h}" rx="${r}" fill="url(#gx)"/>
    <rect x="0" y="0" width="${w}" height="${h}" rx="${r}" fill="url(#gy)" style="mix-blend-mode:screen"/>
    <rect x="${inset}" y="${inset}" width="${innerW}" height="${innerH}" rx="${innerR}" fill="#808080" filter="url(#b)"/>
  </svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/**
 * Aceternity-inspired Liquid Glass surface:
 * - Real SVG <feDisplacementMap> curved-bevel refraction + chromatic edge aberration on Chromium
 * - Silky frosted glass + multi-rim specular sheen fallback on Safari, Firefox, and SSR
 */
export default function LiquidGlass({
  children,
  className = "",
  radius = 20,
  bevelDepth = 14,
  scale = 34,
  aberration = 2,
  frost = 14,
  tint = "obsidian",
  interactive = false,
}: LiquidGlassProps) {
  const rawId = useId();
  const filterId = `lg-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const containerRef = useRef<HTMLDivElement>(null);
  const [dims, setDims] = useState({ width: 0, height: 0 });
  const [useChromiumRefraction, setUseChromiumRefraction] = useState(false);
  const [reducedTransparency, setReducedTransparency] = useState(false);

  useEffect(() => {
    const win = window as unknown as { chrome?: unknown };
    const isChromium = Boolean(win.chrome);
    const mq = window.matchMedia("(prefers-reduced-transparency: reduce)");
    const update = () => {
      setReducedTransparency(mq.matches);
      setUseChromiumRefraction(isChromium && !mq.matches);
    };
    update();
    mq.addEventListener?.("change", update);

    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") {
      return () => mq.removeEventListener?.("change", update);
    }

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.round(entry.contentRect.width);
        const h = Math.round(entry.contentRect.height);
        setDims((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
      }
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
      mq.removeEventListener?.("change", update);
    };
  }, []);

  const displacementUri = useMemo(() => {
    if (!useChromiumRefraction || dims.width === 0 || dims.height === 0) return "";
    return buildBevelDisplacementDataUri(dims.width, dims.height, radius, bevelDepth);
  }, [useChromiumRefraction, dims.width, dims.height, radius, bevelDepth]);

  const tintCfg = TINT_STYLES[tint];
  const hasFilter = Boolean(useChromiumRefraction && displacementUri);

  const backdropStyle = reducedTransparency
    ? "none"
    : hasFilter
    ? `url(#${filterId}) blur(${Math.max(2, frost * 0.6)}px) saturate(165%)`
    : `blur(${frost}px) saturate(165%)`;

  return (
    <div
      ref={containerRef}
      style={{
        borderRadius: radius >= 999 ? "9999px" : `${radius}px`,
        background: tintCfg.background,
        border: tintCfg.border,
        boxShadow: tintCfg.shadow,
        backdropFilter: backdropStyle,
        WebkitBackdropFilter: backdropStyle,
      }}
      className={`relative ${
        interactive
          ? "transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_22px_50px_rgba(176,141,63,0.22)]"
          : ""
      } ${className}`}
    >
      {/* Chromium Optical Bevel Displacement + Chromatic Aberration Filter */}
      {hasFilter && (
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute h-0 w-0 overflow-hidden"
          width="0"
          height="0"
        >
          <defs>
            <filter
              id={filterId}
              x="0%"
              y="0%"
              width="100%"
              height="100%"
              colorInterpolationFilters="sRGB"
            >
              <feImage
                href={displacementUri}
                x="0"
                y="0"
                width={dims.width}
                height={dims.height}
                result="dispMap"
              />
              {aberration > 0 ? (
                <>
                  <feDisplacementMap
                    in="SourceGraphic"
                    in2="dispMap"
                    scale={scale + aberration}
                    xChannelSelector="R"
                    yChannelSelector="G"
                    result="dispR"
                  />
                  <feColorMatrix
                    in="dispR"
                    type="matrix"
                    values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"
                    result="onlyR"
                  />
                  <feDisplacementMap
                    in="SourceGraphic"
                    in2="dispMap"
                    scale={scale}
                    xChannelSelector="R"
                    yChannelSelector="G"
                    result="dispG"
                  />
                  <feColorMatrix
                    in="dispG"
                    type="matrix"
                    values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"
                    result="onlyG"
                  />
                  <feDisplacementMap
                    in="SourceGraphic"
                    in2="dispMap"
                    scale={Math.max(0, scale - aberration)}
                    xChannelSelector="R"
                    yChannelSelector="G"
                    result="dispB"
                  />
                  <feColorMatrix
                    in="dispB"
                    type="matrix"
                    values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"
                    result="onlyB"
                  />
                  <feBlend in="onlyR" in2="onlyG" mode="screen" result="rg" />
                  <feBlend in="rg" in2="onlyB" mode="screen" />
                </>
              ) : (
                <feDisplacementMap
                  in="SourceGraphic"
                  in2="dispMap"
                  scale={scale}
                  xChannelSelector="R"
                  yChannelSelector="G"
                />
              )}
            </filter>
          </defs>
        </svg>
      )}

      {/* Subtle Specular Optical Rim Sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 rounded-[inherit] bg-gradient-to-b from-white/[0.12] via-transparent to-black/[0.06]"
      />

      {children}
    </div>
  );
}
