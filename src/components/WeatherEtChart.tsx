"use client";

import React from "react";
import type { WeatherSnapshot } from "@/lib/domain/schemas";

export function WeatherEtChart({ weather }: { weather: WeatherSnapshot }) {
  const days = weather.daily;
  if (!days || days.length === 0) return null;

  const maxRain = Math.max(12, ...days.map((d) => d.rainMm));
  const maxEt0 = Math.max(6, ...days.map((d) => d.et0Mm));

  const w = 560;
  const h = 190;
  const padL = 36;
  const padR = 36;
  const padT = 18;
  const padB = 34;
  const chartW = w - padL - padR;
  const chartH = h - padT - padB;
  const stepX = chartW / days.length;

  const et0Points = days
    .map((d, i) => {
      const x = padL + stepX * i + stepX / 2;
      const y = padT + chartH - (d.et0Mm / maxEt0) * chartH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <div className="rounded-xl border border-line bg-surface p-3.5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-ink">7-Day Rainfall vs. Evapotranspiration (ET₀)</span>
        <div className="flex items-center gap-3 text-[11px] text-ink-secondary">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#4E89AE]" /> Rain (mm)
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-0.5 w-4 rounded bg-harvest-500" /> ET₀ (mm/day)
          </span>
        </div>
      </div>

      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-44" role="img" aria-label="7-day rainfall and ET0 forecast chart">
        {/* Horizontal guides */}
        {[0, 0.5, 1].map((frac) => {
          const y = padT + chartH * (1 - frac);
          return (
            <g key={frac}>
              <line x1={padL} y1={y} x2={w - padR} y2={y} stroke="#ECE7D8" strokeWidth="1" />
              <text x={padL - 6} y={y + 3} textAnchor="end" fontSize="9" fill="#6B7A6F">
                {Math.round(maxRain * frac)}
              </text>
              <text x={w - padR + 6} y={y + 3} textAnchor="start" fontSize="9" fill="#A96517">
                {(maxEt0 * frac).toFixed(1)}
              </text>
            </g>
          );
        })}

        {/* Rain bars */}
        {days.map((d, i) => {
          const barW = Math.min(34, stepX * 0.52);
          const x = padL + stepX * i + (stepX - barW) / 2;
          const barH = (d.rainMm / maxRain) * chartH;
          const y = padT + chartH - barH;
          return (
            <g key={d.date}>
              <rect
                x={x}
                y={y}
                width={barW}
                height={Math.max(2, barH)}
                rx="3"
                fill="#4E89AE"
                fillOpacity={d.rainMm > 0 ? 0.85 : 0.18}
              >
                <title>{`${d.label}: ${d.rainMm} mm rain, ${d.et0Mm} mm ET₀, ${d.tempMinC}–${d.tempMaxC}°C`}</title>
              </rect>
              <text x={padL + stepX * i + stepX / 2} y={h - 16} textAnchor="middle" fontSize="9.5" fill="#4A594E" fontWeight="500">
                {d.label}
              </text>
              <text x={padL + stepX * i + stepX / 2} y={h - 4} textAnchor="middle" fontSize="8.5" fill="#6B7A6F">
                {Math.round(d.tempMaxC)}°/{Math.round(d.tempMinC)}°
              </text>
            </g>
          );
        })}

        {/* ET0 line */}
        <polyline
          fill="none"
          stroke="#C87D20"
          strokeWidth="2.4"
          strokeLinejoin="round"
          strokeLinecap="round"
          points={et0Points}
        />
        {days.map((d, i) => {
          const x = padL + stepX * i + stepX / 2;
          const y = padT + chartH - (d.et0Mm / maxEt0) * chartH;
          return (
            <circle key={`pt-${d.date}`} cx={x} cy={y} r="3.2" fill="#FFFFFF" stroke="#C87D20" strokeWidth="2" />
          );
        })}
      </svg>
    </div>
  );
}
