"use client";

import { useState } from "react";
import { LineChart } from "lucide-react";
import type { BurndownPoint } from "@/lib/sprint-reports";
import { fullDateTimeTitle } from "@/lib/format-date";

const WIDTH = 640;
const HEIGHT = 220;
const PAD_LEFT = 28;
const PAD_RIGHT = 12;
const PAD_TOP = 12;
const PAD_BOTTOM = 24;

// RP-1: remaining work vs. time. Two series — Actual (solid, Primary) and
// Ideal (dashed, Slate — a reference guideline, not a real data series, so
// it doesn't need its own categorical hue) — both direct-labeled via the
// legend since there are exactly 2 (dataviz skill: legend always present
// for ≥2 series). Hover crosshair + tooltip per the skill's interaction
// rule for line charts; thin 2px strokes, rounded caps.
export function BurndownChart({
  points,
  totalItems,
}: {
  points: BurndownPoint[];
  totalItems: number;
}) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  if (points.length === 0) {
    return (
      <div className="py-8 text-center">
        <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-muted text-slate">
          <LineChart className="h-5 w-5" />
        </div>
        <p className="text-xs text-slate">Burndown appears once items are added to this Sprint.</p>
      </div>
    );
  }

  const plotW = WIDTH - PAD_LEFT - PAD_RIGHT;
  const plotH = HEIGHT - PAD_TOP - PAD_BOTTOM;
  const yMax = Math.max(totalItems, ...points.map((p) => p.remaining), 1);

  const xAt = (i: number) => PAD_LEFT + (points.length === 1 ? 0 : (i / (points.length - 1)) * plotW);
  const yAt = (v: number) => PAD_TOP + (1 - v / yMax) * plotH;

  const actualPath = points.map((p, i) => `${i === 0 ? "M" : "L"}${xAt(i)},${yAt(p.remaining)}`).join(" ");
  const idealPath = points.map((p, i) => `${i === 0 ? "M" : "L"}${xAt(i)},${yAt(p.ideal)}`).join(" ");

  const hovered = hoverIndex !== null ? points[hoverIndex] : null;
  const gridLines = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(yMax * t));

  return (
    <div>
      <div className="mb-3 flex items-center gap-4 text-[11px] font-medium text-slate">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-4 rounded-full bg-primary" />
          Remaining
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="inline-block h-0.5 w-4 rounded-full bg-slate"
            style={{ backgroundImage: "repeating-linear-gradient(90deg, currentColor 0 4px, transparent 4px 7px)" }}
          />
          Ideal
        </span>
      </div>

      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="w-full"
        role="img"
        aria-label="Sprint burndown chart: remaining items vs. time"
        onMouseLeave={() => setHoverIndex(null)}
      >
        {gridLines.map((v) => (
          <line
            key={v}
            x1={PAD_LEFT}
            x2={WIDTH - PAD_RIGHT}
            y1={yAt(v)}
            y2={yAt(v)}
            className="stroke-border"
            strokeWidth={1}
          />
        ))}
        {gridLines.map((v) => (
          <text key={v} x={PAD_LEFT - 6} y={yAt(v) + 3} textAnchor="end" className="fill-slate text-[9px]">
            {v}
          </text>
        ))}

        <path d={idealPath} fill="none" className="stroke-slate" strokeWidth={2} strokeDasharray="4 3" strokeLinecap="round" />
        <path d={actualPath} fill="none" className="stroke-primary" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />

        {points.map((p, i) => (
          <circle key={p.date} cx={xAt(i)} cy={yAt(p.remaining)} r={3} className="fill-primary" />
        ))}

        {/* Wide invisible hit targets — bigger than the marks themselves, per the skill's interaction rule. */}
        {points.map((p, i) => (
          <rect
            key={`hit-${p.date}`}
            x={xAt(i) - plotW / Math.max(1, points.length - 1) / 2}
            y={PAD_TOP}
            width={plotW / Math.max(1, points.length - 1)}
            height={plotH}
            fill="transparent"
            onMouseEnter={() => setHoverIndex(i)}
          />
        ))}

        {hovered && hoverIndex !== null && (
          <line
            x1={xAt(hoverIndex)}
            x2={xAt(hoverIndex)}
            y1={PAD_TOP}
            y2={HEIGHT - PAD_BOTTOM}
            className="stroke-slate"
            strokeWidth={1}
            strokeDasharray="2 2"
          />
        )}

        {points.length > 1 && (
          <>
            <text x={xAt(0)} y={HEIGHT - 6} textAnchor="start" className="fill-slate text-[9px]">
              <title>{fullDateTimeTitle(points[0].date)}</title>
              {new Date(points[0].date).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
            </text>
            <text x={xAt(points.length - 1)} y={HEIGHT - 6} textAnchor="end" className="fill-slate text-[9px]">
              <title>{fullDateTimeTitle(points[points.length - 1].date)}</title>
              {new Date(points[points.length - 1].date).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
            </text>
          </>
        )}
      </svg>

      {hovered && (
        <div className="mt-1 flex items-center justify-center gap-3 text-[11px] text-ink">
          <span className="font-medium" title={fullDateTimeTitle(hovered.date)}>
            {new Date(hovered.date).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
          </span>
          <span className="text-primary">Remaining: {hovered.remaining}</span>
          <span className="text-slate">Ideal: {hovered.ideal}</span>
        </div>
      )}
    </div>
  );
}
