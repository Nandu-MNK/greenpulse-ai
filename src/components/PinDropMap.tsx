"use client";

import React, { useRef } from "react";
import { MapPin, LocateFixed } from "lucide-react";
import { REGION_PRESETS, type RegionPreset } from "@/lib/domain/types";

interface PinDropMapProps {
  lat: number;
  lng: number;
  onChange: (coords: { lat: number; lng: number; preset?: RegionPreset }) => void;
}

// Bounding box covering India & surrounding agricultural zones
const BOUNDS = {
  minLat: 7.5,
  maxLat: 36.0,
  minLng: 67.5,
  maxLng: 97.5,
};

function toSvg(lat: number, lng: number): { x: number; y: number } {
  const x = ((lng - BOUNDS.minLng) / (BOUNDS.maxLng - BOUNDS.minLng)) * 320;
  const y = (1 - (lat - BOUNDS.minLat) / (BOUNDS.maxLat - BOUNDS.minLat)) * 280;
  return {
    x: Math.max(8, Math.min(312, x)),
    y: Math.max(8, Math.min(272, y)),
  };
}

function fromSvg(x: number, y: number): { lat: number; lng: number } {
  const lng = BOUNDS.minLng + (x / 320) * (BOUNDS.maxLng - BOUNDS.minLng);
  const lat = BOUNDS.maxLat - (y / 280) * (BOUNDS.maxLat - BOUNDS.minLat);
  return {
    lat: Number(Math.max(BOUNDS.minLat, Math.min(BOUNDS.maxLat, lat)).toFixed(4)),
    lng: Number(Math.max(BOUNDS.minLng, Math.min(BOUNDS.maxLng, lng)).toFixed(4)),
  };
}

// Stylized India polygon path in (lng, lat) space for crisp offline pin-drop context
const INDIA_OUTLINE: [number, number][] = [
  [74.2, 34.2], [77.6, 35.2], [79.1, 32.8], [80.8, 29.8], [84.6, 27.6],
  [88.6, 27.2], [92.2, 27.6], [96.0, 28.0], [95.0, 24.4], [92.8, 22.4],
  [90.8, 24.8], [88.9, 21.8], [86.8, 20.4], [84.6, 18.8], [83.3, 17.7],
  [81.1, 15.8], [80.3, 13.0], [79.8, 10.2], [77.5, 8.1], [76.2, 9.9],
  [74.7, 13.2], [73.6, 16.5], [72.7, 20.2], [70.2, 20.8], [68.4, 23.4],
  [70.8, 25.0], [70.5, 27.4], [73.2, 29.6], [74.6, 31.8], [74.2, 34.2],
];

export function PinDropMap({ lat, lng, onChange }: PinDropMapProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const active = toSvg(lat, lng);

  const outlinePath = INDIA_OUTLINE.map(([lo, la], i) => {
    const pt = toSvg(la, lo);
    return `${i === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
  }).join(" ") + " Z";

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = ((e.clientX - rect.left) / rect.width) * 320;
    const y = ((e.clientY - rect.top) / rect.height) * 280;
    onChange(fromSvg(x, y));
  };

  const handleUseGps = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onChange({
          lat: Number(pos.coords.latitude.toFixed(4)),
          lng: Number(pos.coords.longitude.toFixed(4)),
        });
      },
      () => {
        // Silently ignore if user denies permission
      },
      { timeout: 6000 }
    );
  };

  return (
    <div className="rounded-xl border border-line bg-[#F6F4EC] p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-medium text-ink-secondary">
          <MapPin className="h-3.5 w-3.5 text-forest-600" />
          <span>Click map to drop plot pin (offline-ready)</span>
        </div>
        <button
          type="button"
          onClick={handleUseGps}
          className="inline-flex items-center gap-1 rounded-md border border-line bg-surface px-2 py-1 text-[11px] font-medium text-forest-700 hover:bg-forest-50 transition"
        >
          <LocateFixed className="h-3 w-3" />
          Use GPS
        </button>
      </div>

      <div className="relative overflow-hidden rounded-lg border border-line bg-[#E8EFE9]">
        <svg
          ref={svgRef}
          viewBox="0 0 320 280"
          role="img"
          aria-label="Interactive India pin-drop map selector"
          onClick={handleSvgClick}
          className="h-52 w-full cursor-crosshair select-none"
        >
          {/* Subtle lat/lng grid lines */}
          {[70, 140, 210].map((y) => (
            <line key={`h-${y}`} x1="0" y1={y} x2="320" y2={y} stroke="#D4E0D6" strokeWidth="1" strokeDasharray="3 4" />
          ))}
          {[80, 160, 240].map((x) => (
            <line key={`v-${x}`} x1={x} y1="0" x2={x} y2="280" stroke="#D4E0D6" strokeWidth="1" strokeDasharray="3 4" />
          ))}

          {/* Country silhouette */}
          <path d={outlinePath} fill="#FCFBF6" stroke="#95B19D" strokeWidth="1.5" />

          {/* Preset hub pins */}
          {REGION_PRESETS.map((preset) => {
            const p = toSvg(preset.lat, preset.lng);
            const isSelected =
              Math.abs(preset.lat - lat) < 0.2 && Math.abs(preset.lng - lng) < 0.2;
            return (
              <g
                key={preset.id}
                onClick={(e) => {
                  e.stopPropagation();
                  onChange({ lat: preset.lat, lng: preset.lng, preset });
                }}
                className="cursor-pointer"
              >
                <title>{`${preset.village}, ${preset.district}, ${preset.state}`}</title>
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={isSelected ? 5 : 3.5}
                  fill={isSelected ? "#C87D20" : "#2D6A4F"}
                  fillOpacity={isSelected ? 1 : 0.72}
                  stroke="#FFFFFF"
                  strokeWidth="1.2"
                />
                {isSelected && (
                  <text
                    x={p.x + 7}
                    y={p.y + 3}
                    fontSize="9"
                    fontWeight="600"
                    fill="#1B4332"
                  >
                    {preset.village}
                  </text>
                )}
              </g>
            );
          })}

          {/* Active dropped pin */}
          <g transform={`translate(${active.x}, ${active.y})`}>
            <circle r="11" fill="#B44C32" fillOpacity="0.16" />
            <circle r="5.5" fill="#B44C32" stroke="#FFFFFF" strokeWidth="1.8" />
          </g>
        </svg>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-ink-secondary">
        <span>Lat: {lat.toFixed(4)}° N</span>
        <span>Lng: {lng.toFixed(4)}° E</span>
      </div>
    </div>
  );
}
