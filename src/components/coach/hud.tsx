"use client";

import { useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion, useSpring, useTransform } from "motion/react";
import { AlertTriangle, CheckCircle2, Cpu, Gauge, Timer, Zap } from "lucide-react";
import { CUES, CueId } from "@/lib/exercises";
import { QUALITY_COLORS, Quality } from "@/lib/draw";
import { cn, springs } from "@/lib/utils";

/** Number that springs to its target (count-up). */
export function CountUp({ value, className, decimals = 0 }: { value: number; className?: string; decimals?: number }) {
  const reduce = useReducedMotion();
  const mv = useSpring(reduce ? value : 0, { stiffness: 90, damping: 20 });
  const text = useTransform(mv, (v) => v.toFixed(decimals));
  useEffect(() => {
    if (reduce) mv.jump(value);
    else mv.set(value);
  }, [value, mv, reduce]);
  return <motion.span className={className}>{text}</motion.span>;
}

/** Big rep counter that pops with a spring on every rep. */
export function RepCounterDisplay({ reps, quality }: { reps: number; quality: Quality }) {
  const reduce = useReducedMotion();
  const color = QUALITY_COLORS[quality === "idle" ? "good" : quality];
  return (
    <div className="relative flex h-28 items-center justify-center overflow-hidden">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={reps}
          initial={reduce ? false : { y: 40, scale: 0.4, opacity: 0, filter: "blur(6px)" }}
          animate={{ y: 0, scale: 1, opacity: 1, filter: "blur(0px)" }}
          exit={reduce ? { opacity: 0 } : { y: -40, scale: 1.4, opacity: 0, filter: "blur(6px)" }}
          transition={springs.bouncy}
          className="font-sans text-[92px] font-semibold leading-none tracking-tight"
          style={{ textShadow: `0 0 40px ${color}55` }}
        >
          {reps}
        </motion.span>
      </AnimatePresence>
      {!reduce && (
        <AnimatePresence>
          <motion.span
            key={`ring-${reps}`}
            className="pointer-events-none absolute size-24 rounded-full border-2"
            style={{ borderColor: color }}
            initial={{ scale: 0.6, opacity: reps ? 0.9 : 0 }}
            animate={{ scale: 1.8, opacity: 0 }}
            transition={{ duration: 0.7, ease: "easeOut" }}
          />
        </AnimatePresence>
      )}
    </div>
  );
}

export function scoreStatus(score: number) {
  if (score >= 85) return { label: "Great", color: "#0aac23", ink: "#53c556", Icon: CheckCircle2 };
  if (score >= 60) return { label: "Okay", color: "#fbb315", ink: "#fbb315", Icon: AlertTriangle };
  return { label: "Needs work", color: "#dc3c3d", ink: "#ff6b6b", Icon: AlertTriangle };
}

/** Animated circular form-score gauge. */
export function ScoreRing({ score, size = 132, empty = false }: { score: number; size?: number; empty?: boolean }) {
  const reduce = useReducedMotion();
  const stroke = Math.max(8, size / 14);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const progress = useSpring(0, { stiffness: 80, damping: 18 });
  const dash = useTransform(progress, (p) => `${(p / 100) * c} ${c}`);
  useEffect(() => {
    if (reduce) progress.jump(empty ? 0 : score);
    else progress.set(empty ? 0 : score);
  }, [score, empty, progress, reduce]);
  const st = scoreStatus(score);
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id={`ring-${size}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={empty ? "#3a3f52" : st.color} />
            <stop offset="100%" stopColor={empty ? "#3a3f52" : "#22d3ee"} />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,0.08)" strokeWidth={stroke} fill="none" />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={`url(#ring-${size})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          style={{ strokeDasharray: dash, filter: empty ? undefined : `drop-shadow(0 0 8px ${st.color}88)` }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="text-3xl font-semibold leading-none" style={{ fontSize: size / 4.2 }}>
            {empty ? "--" : <CountUp value={score} />}
          </div>
          <div className="mt-1 flex items-center justify-center gap-1 text-[11px] font-medium text-ink-2">
            {!empty && <st.Icon className="size-3" style={{ color: st.ink }} />}
            {empty ? "No reps yet" : st.label}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Range-of-motion meter: 0 at lockout, full at target depth. */
export function RomBar({ progress, active }: { progress: number; active: boolean }) {
  const reduce = useReducedMotion();
  const hit = progress >= 0.999;
  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-xs text-ink-3">
        <span>Range of motion</span>
        <span className={cn("font-medium", hit ? "text-lime" : "text-ink-2")}>{hit ? "Depth hit!" : `${Math.round(progress * 100)}%`}</span>
      </div>
      <div className="relative h-3 overflow-hidden rounded-full bg-white/8">
        <motion.div
          className="absolute inset-y-0 left-0 rounded-full"
          style={{
            background: hit ? "linear-gradient(90deg,#84cc16,#b5ff4d)" : "linear-gradient(90deg,#7c5cff,#22d3ee)",
            boxShadow: active ? "0 0 18px rgba(34,211,238,0.6)" : undefined,
          }}
          animate={{ width: `${Math.max(4, progress * 100)}%` }}
          transition={reduce ? { duration: 0 } : springs.snappy}
        />
        <div className="absolute inset-y-0 right-[2px] w-[2px] rounded bg-white/40" title="Target depth" />
      </div>
    </div>
  );
}

/** Stack of live form cues with spring enter/exit. */
export function CueStack({ cues, lastGood }: { cues: CueId[]; lastGood: number }) {
  const reduce = useReducedMotion();
  const items = cues.length ? cues : [];
  return (
    <div className="flex min-h-[96px] flex-col gap-2">
      <AnimatePresence mode="popLayout" initial={false}>
        {items.map((id) => {
          const cue = CUES[id];
          return (
            <motion.div
              layout
              key={id}
              initial={reduce ? { opacity: 0 } : { opacity: 0, x: 30, scale: 0.9 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, x: -20, scale: 0.9 }}
              transition={springs.bouncy}
              className="flex items-center gap-2.5 rounded-2xl border border-warn/30 bg-warn/10 px-3.5 py-2.5 text-sm font-medium text-[#ffd37a]"
            >
              <AlertTriangle className="size-4 shrink-0" />
              {cue.text}
            </motion.div>
          );
        })}
        {!items.length && (
          <motion.div
            layout
            key={`good-${lastGood}`}
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={springs.bouncy}
            className="flex items-center gap-2.5 rounded-2xl border border-lime/25 bg-lime/10 px-3.5 py-2.5 text-sm font-medium text-lime"
          >
            <CheckCircle2 className="size-4 shrink-0" />
            Form looks good. Keep going!
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export interface Perf {
  fps: number;
  inferMs: number;
  delegate: string;
  frameMs: number;
}

/** Live FPS / latency readout over the video. */
export function PerfChip({ perf }: { perf: Perf }) {
  const fpsColor = perf.fps >= 24 ? "text-lime" : perf.fps >= 15 ? "text-warn" : "text-[#ff6b6b]";
  return (
    <div className="flex items-center gap-3 whitespace-nowrap rounded-full border border-white/10 bg-black/55 px-3 py-1.5 font-mono text-[11px] text-ink-2 backdrop-blur-md tabular-nums">
      <span className="flex items-center gap-1">
        <Gauge className="size-3" />
        <span className={fpsColor}>{perf.fps.toFixed(0)}</span> fps
      </span>
      <span className="flex items-center gap-1">
        <Zap className="size-3" />
        {perf.inferMs.toFixed(1)} ms
      </span>
      <span className="hidden items-center gap-1 sm:flex">
        <Timer className="size-3" />
        {perf.frameMs.toFixed(1)} ms frame
      </span>
      <span className="flex items-center gap-1">
        <Cpu className="size-3" />
        {perf.delegate}
      </span>
    </div>
  );
}
