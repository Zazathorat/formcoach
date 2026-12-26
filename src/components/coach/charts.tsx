"use client";

import { useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import type { AngleSample, RepRecord } from "@/lib/repCounter";
import { CUES } from "@/lib/exercises";
import { scoreStatus } from "./hud";

const SERIES = "#338ced"; // dataviz slot 1, dark step
const TEXT_2 = "#9c9c9c";
const GRID = "rgba(255,255,255,0.07)";
const SURFACE = "#11131b";
/** Samples further apart than this are drawn as separate segments. */
const GAP_MS = 1500;

function useWidth<T extends HTMLElement>() {
  // Callback ref: re-observes whenever the element changes (empty state → chart).
  const [el, ref] = useState<T | null>(null);
  // Start narrow: the container must size the chart, never the other way round.
  const [w, setW] = useState(260);
  useEffect(() => {
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(240, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  return [ref, w] as const;
}

/** Downsample to at most `max` points by striding (keeps chart cheap to render). */
function downsample(s: readonly AngleSample[], max = 500) {
  if (s.length <= max) return s;
  const step = s.length / max;
  const out: AngleSample[] = [];
  for (let i = 0; i < max; i++) out.push(s[Math.floor(i * step)]);
  out.push(s[s.length - 1]);
  return out;
}

interface AngleChartProps {
  samples: readonly AngleSample[];
  reps: readonly RepRecord[];
  lockout: number;
  target: number;
  joint: string;
}

/** Joint angle over the session, with lockout/target reference lines and rep-bottom markers. */
export function AngleChart({ samples, reps, lockout, target, joint }: AngleChartProps) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const reduce = useReducedMotion();
  const [hover, setHover] = useState<number | null>(null);
  const H = 240;
  const pad = { l: 40, r: 92, t: 14, b: 28 };
  const data = useMemo(() => downsample(samples), [samples]);
  const t0 = data[0]?.t ?? 0;
  const t1 = data[data.length - 1]?.t ?? 1;
  const yMin = 0, yMax = 180;
  const x = (t: number) => pad.l + ((t - t0) / Math.max(1, t1 - t0)) * (width - pad.l - pad.r);
  const y = (a: number) => pad.t + (1 - (a - yMin) / (yMax - yMin)) * (H - pad.t - pad.b);
  // Split into segments wherever tracking paused or the body left the frame,
  // so gaps are shown as gaps rather than bridged with a straight line.
  const segments: AngleSample[][] = [];
  const gap = Math.max(GAP_MS, ((t1 - t0) / Math.max(1, data.length)) * 3);
  for (let i = 0; i < data.length; i++) {
    if (!i || data[i].t - data[i - 1].t > gap) segments.push([]);
    segments[segments.length - 1].push(data[i]);
  }
  const segPath = (s: AngleSample[]) => s.map((d, i) => `${i ? "L" : "M"}${x(d.t).toFixed(1)},${y(d.angle).toFixed(1)}`).join("");
  const path = segments.map(segPath).join("");
  const area = segments
    .filter((s) => s.length > 1)
    .map((s) => `${segPath(s)}L${x(s[s.length - 1].t)},${y(0)}L${x(s[0].t)},${y(0)}Z`)
    .join("");
  const secs = (t1 - t0) / 1000;
  const xticks = niceTicks(secs);

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    if (!data.length) return;
    const t = t0 + ((px - pad.l) / (width - pad.l - pad.r)) * (t1 - t0);
    let best = 0;
    for (let i = 1; i < data.length; i++) if (Math.abs(data[i].t - t) < Math.abs(data[best].t - t)) best = i;
    setHover(best);
  };
  const hd = hover !== null ? data[hover] : null;
  const nearRep = hd ? reps.find((r) => Math.abs(r.minAt - hd.t) < 600) : undefined;

  if (!data.length) {
    return (
      <div ref={ref} className="grid h-60 place-items-center text-sm text-ink-3">
        No angle data recorded.
      </div>
    );
  }

  return (
    <div ref={ref} className="relative w-full min-w-0 overflow-hidden">
      <svg
        width={width}
        height={H}
        className="block touch-none"
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
        role="img"
        aria-label={`${joint} angle over time`}
      >
        {[0, 45, 90, 135, 180].map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={width - pad.r} y1={y(v)} y2={y(v)} stroke={GRID} strokeWidth={1} />
            <text x={pad.l - 8} y={y(v)} fill={TEXT_2} fontSize={11} textAnchor="end" dominantBaseline="middle" className="tabular-nums">
              {v}°
            </text>
          </g>
        ))}
        {xticks.map((s) => (
          <text key={s} x={x(t0 + s * 1000)} y={H - 8} fill={TEXT_2} fontSize={11} textAnchor="middle" className="tabular-nums">
            {s}s
          </text>
        ))}
        <path d={area} fill={SERIES} opacity={0.1} />
        {/* Reference lines: under the data line. */}
        {[
          { v: lockout, name: "Lockout" },
          { v: target, name: "Target" },
        ].map((r) => (
          <g key={r.name}>
            <line x1={pad.l} x2={width - pad.r} y1={y(r.v)} y2={y(r.v)} stroke={TEXT_2} strokeWidth={1.5} strokeDasharray="6 4" />
            <text x={width - pad.r + 8} y={y(r.v)} fill={TEXT_2} fontSize={11} dominantBaseline="middle">
              {r.name} {r.v}°
            </text>
          </g>
        ))}
        <motion.path
          d={path}
          fill="none"
          stroke={SERIES}
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
          initial={reduce ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.2, ease: "easeOut" }}
        />
        {reps.map((r) => (
          <circle key={r.index} cx={x(r.minAt)} cy={y(r.minAngle)} r={4.5} fill={SERIES} stroke={SURFACE} strokeWidth={2} />
        ))}
        {hd && (
          <g>
            <line x1={x(hd.t)} x2={x(hd.t)} y1={pad.t} y2={H - pad.b} stroke="rgba(255,255,255,0.35)" strokeWidth={1} />
            <circle cx={x(hd.t)} cy={y(hd.angle)} r={5} fill={SERIES} stroke={SURFACE} strokeWidth={2} />
          </g>
        )}
      </svg>
      {hd && (
        <div
          className="pointer-events-none absolute top-2 z-10 rounded-xl border border-white/10 bg-[#11131b]/95 px-3 py-2 text-xs shadow-xl"
          style={{ left: Math.min(width - 170, Math.max(0, x(hd.t) + 12)) }}
        >
          <div className="text-ink-3 tabular-nums">{((hd.t - t0) / 1000).toFixed(1)} s</div>
          <div className="font-medium text-ink">
            {joint} {Math.round(hd.angle)}°
          </div>
          {nearRep && (
            <div className="mt-1 text-ink-2">
              Rep {nearRep.index} bottom: {Math.round(nearRep.minAngle)}°, score {nearRep.score}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function niceTicks(secs: number): number[] {
  const steps = [1, 2, 5, 10, 15, 30, 60, 120, 300];
  const step = steps.find((s) => secs / s <= 6) ?? 600;
  const out: number[] = [];
  for (let s = 0; s <= secs + 0.001; s += step) out.push(s);
  return out;
}

/** Per-rep score columns, status-colored, value on the cap. */
export function RepBars({ reps }: { reps: readonly RepRecord[] }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const reduce = useReducedMotion();
  const [hover, setHover] = useState<number | null>(null);
  const H = 170;
  const pad = { l: 8, r: 8, t: 22, b: 24 };
  const n = Math.max(1, reps.length);
  const band = (width - pad.l - pad.r) / n;
  const bw = Math.min(24, band * 0.6);
  const ih = H - pad.t - pad.b;
  if (!reps.length)
    return (
      <div ref={ref} className="grid h-40 place-items-center text-sm text-ink-3">
        No reps to show.
      </div>
    );
  const showLabels = band >= 22;
  const hr = hover !== null ? reps[hover] : null;
  return (
    <div ref={ref} className="relative w-full min-w-0 overflow-hidden">
      <svg width={width} height={H} className="block" role="img" aria-label="Form score per rep">
        <line x1={pad.l} x2={width - pad.r} y1={H - pad.b} y2={H - pad.b} stroke={GRID} />
        {reps.map((r, i) => {
          const st = scoreStatus(r.score);
          const h = Math.max(4, (r.score / 100) * ih);
          const cx = pad.l + band * i + band / 2;
          const yTop = H - pad.b - h;
          const d = `M${cx - bw / 2},${H - pad.b}V${yTop + 4}Q${cx - bw / 2},${yTop} ${cx - bw / 2 + 4},${yTop}H${cx + bw / 2 - 4}Q${cx + bw / 2},${yTop} ${cx + bw / 2},${yTop + 4}V${H - pad.b}Z`;
          return (
            <g key={r.index} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)}>
              <rect x={cx - band / 2} y={pad.t} width={band} height={ih} fill="transparent" />
              <motion.path
                d={d}
                fill={st.color}
                opacity={hover === null || hover === i ? 1 : 0.45}
                style={{ transformOrigin: `${cx}px ${H - pad.b}px` }}
                initial={reduce ? false : { scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ type: "spring", stiffness: 260, damping: 20, delay: reduce ? 0 : i * 0.05 }}
              />
              {showLabels && (
                <text x={cx} y={yTop - 6} fill="#efefef" fontSize={11} textAnchor="middle" className="tabular-nums">
                  {r.score}
                </text>
              )}
              {showLabels && (
                <text x={cx} y={H - 8} fill={TEXT_2} fontSize={10} textAnchor="middle">
                  {r.index}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {hr && (
        <div className="pointer-events-none absolute right-2 top-0 z-10 max-w-[220px] rounded-xl border border-white/10 bg-[#11131b]/95 px-3 py-2 text-xs shadow-xl">
          <div className="font-medium text-ink">
            Rep {hr.index}: {hr.score} ({scoreStatus(hr.score).label})
          </div>
          <div className="text-ink-2">
            Bottom {Math.round(hr.minAngle)}°, {(hr.durationMs / 1000).toFixed(1)} s
          </div>
          {hr.issues.length > 0 && <div className="mt-1 text-[#ffd37a]">{hr.issues.map((i) => CUES[i].text).join(", ")}</div>}
        </div>
      )}
      <div className="mt-2 flex flex-wrap gap-4 text-xs text-ink-2">
        {[95, 70, 40].map((s) => {
          const st = scoreStatus(s);
          return (
            <span key={s} className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm" style={{ background: st.color }} />
              <st.Icon className="size-3" style={{ color: st.ink }} />
              {st.label} {s === 95 ? "(85+)" : s === 70 ? "(60-84)" : "(<60)"}
            </span>
          );
        })}
      </div>
    </div>
  );
}
