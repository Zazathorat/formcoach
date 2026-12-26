"use client";

import { useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import confetti from "canvas-confetti";
import { ArrowLeft, RotateCcw, Table2, BarChart3, Trophy, Timer, ArrowDownToLine, Activity } from "lucide-react";
import { CUES, CueId, EXERCISES, ExerciseId } from "@/lib/exercises";
import type { AngleSample, RepRecord } from "@/lib/repCounter";
import { sessionScore } from "@/lib/repCounter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { springs } from "@/lib/utils";
import { CountUp, ScoreRing, scoreStatus } from "./hud";
import { AngleChart, RepBars } from "./charts";

export interface SessionResult {
  exercise: ExerciseId;
  reps: readonly RepRecord[];
  samples: readonly AngleSample[];
  durationMs: number;
  source: "camera" | "demo";
  perf: { medianInferMs: number; p95InferMs: number; avgFps: number; delegate: string; frames: number };
}

const container = { hidden: {}, show: { transition: { staggerChildren: 0.07 } } };
const item = {
  hidden: { opacity: 0, y: 24, scale: 0.97 },
  show: { opacity: 1, y: 0, scale: 1, transition: springs.gentle },
};

export function Summary({ result, onAgain, onBack }: { result: SessionResult; onAgain: () => void; onBack: () => void }) {
  const reduce = useReducedMotion();
  const cfg = EXERCISES[result.exercise];
  const score = sessionScore(result.reps);
  const [table, setTable] = useState(false);
  const reps = result.reps;

  const stats = useMemo(() => {
    const tempo = reps.length ? reps.reduce((s, r) => s + r.durationMs, 0) / reps.length / 1000 : 0;
    const deepest = reps.length ? Math.min(...reps.map((r) => r.minAngle)) : NaN;
    const best = reps.length ? Math.max(...reps.map((r) => r.score)) : 0;
    const faults = new Map<CueId, number>();
    for (const r of reps) for (const i of r.issues) faults.set(i, (faults.get(i) ?? 0) + 1);
    return { tempo, deepest, best, faults: [...faults.entries()].sort((a, b) => b[1] - a[1]) };
  }, [reps]);

  useEffect(() => {
    if (reduce || reps.length < 3 || score < 85) return;
    const end = Date.now() + 900;
    const colors = ["#b5ff4d", "#7c5cff", "#22d3ee", "#ffffff"];
    const frame = () => {
      confetti({ particleCount: 4, angle: 60, spread: 70, origin: { x: 0, y: 0.7 }, colors });
      confetti({ particleCount: 4, angle: 120, spread: 70, origin: { x: 1, y: 0.7 }, colors });
      if (Date.now() < end) requestAnimationFrame(frame);
    };
    frame();
  }, [reduce, reps.length, score]);

  const st = scoreStatus(score);
  const headline = !reps.length
    ? "No reps counted this time"
    : score >= 85
      ? "Clean session. Nailed it."
      : score >= 60
        ? "Solid work, a few things to tune"
        : "Good effort. Let's fix that form";

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="mx-auto w-full max-w-6xl px-4 pb-20 pt-6 sm:px-6">
      <motion.div variants={item} className="mb-6 flex items-center justify-between gap-3">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft /> Exercises
        </Button>
        <Button variant="lime" size="sm" onClick={onAgain}>
          <RotateCcw /> Train again
        </Button>
      </motion.div>

      <motion.div variants={item}>
        <Card className="relative overflow-hidden p-6 sm:p-8">
          <div
            className="pointer-events-none absolute -right-20 -top-20 size-72 rounded-full blur-3xl"
            style={{ background: reps.length ? `${st.color}33` : "#7c5cff22" }}
          />
          <div className="relative flex flex-col items-start gap-8 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="mb-2 text-sm text-ink-3">
                {cfg.name} session · {(result.durationMs / 1000).toFixed(0)} s · {result.source === "demo" ? "demo video" : "webcam"}
              </div>
              <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{headline}</h1>
              <div className="mt-6 flex items-end gap-3">
                <CountUp value={reps.length} className="text-7xl font-semibold leading-none tracking-tight" />
                <span className="pb-2 text-lg text-ink-2">reps</span>
              </div>
            </div>
            <div className="flex flex-col items-center gap-2">
              <ScoreRing score={score} size={168} empty={!reps.length} />
              <span className="text-xs uppercase tracking-[0.14em] text-ink-3">Form score</span>
            </div>
          </div>
        </Card>
      </motion.div>

      <motion.div variants={container} className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: "Best rep score", value: stats.best, suffix: "", Icon: Trophy, ok: reps.length > 0 },
          { label: "Avg rep tempo", value: stats.tempo, suffix: " s", Icon: Timer, decimals: 1, ok: reps.length > 0 },
          { label: `Deepest ${cfg.joint.toLowerCase()} angle`, value: stats.deepest, suffix: "°", Icon: ArrowDownToLine, ok: reps.length > 0 },
          { label: "Median inference", value: result.perf.medianInferMs, suffix: " ms", Icon: Activity, decimals: 1, ok: result.perf.frames > 0 },
        ].map((s) => (
          <motion.div key={s.label} variants={item} whileHover={reduce ? undefined : { y: -4, scale: 1.02 }} transition={springs.bouncy}>
            <Card className="h-full p-5">
              <div className="flex items-center gap-2 text-xs text-ink-3">
                <s.Icon className="size-3.5" />
                {s.label}
              </div>
              <div className="mt-3 text-3xl font-semibold tracking-tight">
                {s.ok ? (
                  <>
                    <CountUp value={s.value} decimals={s.decimals ?? 0} />
                    <span className="text-lg text-ink-2">{s.suffix}</span>
                  </>
                ) : (
                  <span className="text-ink-3">--</span>
                )}
              </div>
            </Card>
          </motion.div>
        ))}
      </motion.div>

      <motion.div variants={item} className="mt-4 min-w-0">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>{cfg.joint} angle over time</CardTitle>
              <p className="mt-1 text-sm text-ink-2">
                {cfg.tagline}. Dots mark the bottom of each counted rep.
              </p>
            </div>
          </CardHeader>
          <CardContent>
            <AngleChart samples={result.samples} reps={reps} lockout={cfg.restAbove} target={cfg.targetDepth} joint={cfg.joint} />
          </CardContent>
        </Card>
      </motion.div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[1.4fr_1fr]">
        <motion.div variants={item} className="min-w-0">
          <Card className="h-full">
            <CardHeader>
              <CardTitle>Score per rep</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => setTable((t) => !t)} aria-pressed={table}>
                {table ? <BarChart3 /> : <Table2 />} {table ? "Chart" : "Table"}
              </Button>
            </CardHeader>
            <CardContent>
              {table ? (
                <div className="max-h-64 overflow-auto">
                  <table className="w-full text-left text-sm tabular-nums">
                    <thead className="text-xs text-ink-3">
                      <tr>
                        <th className="py-2 font-medium">Rep</th>
                        <th className="font-medium">Score</th>
                        <th className="font-medium">Bottom</th>
                        <th className="font-medium">Time</th>
                        <th className="font-medium">Faults</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reps.map((r) => (
                        <tr key={r.index} className="border-t border-line">
                          <td className="py-2">{r.index}</td>
                          <td>
                            {r.score} <span className="text-ink-3">{scoreStatus(r.score).label}</span>
                          </td>
                          <td>{Math.round(r.minAngle)}°</td>
                          <td>{(r.durationMs / 1000).toFixed(1)} s</td>
                          <td className="text-ink-2">{r.issues.map((i) => CUES[i].text).join(", ") || "None"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!reps.length && <p className="py-6 text-center text-sm text-ink-3">No reps to show.</p>}
                </div>
              ) : (
                <RepBars reps={reps} />
              )}
            </CardContent>
          </Card>
        </motion.div>
        <motion.div variants={item} className="min-w-0">
          <Card className="h-full">
            <CardHeader>
              <CardTitle>What to work on</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {stats.faults.length ? (
                stats.faults.map(([id, n], i) => (
                  <motion.div
                    key={id}
                    initial={reduce ? false : { opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ ...springs.bouncy, delay: reduce ? 0 : 0.3 + i * 0.08 }}
                    className="flex items-center justify-between rounded-2xl border border-line bg-white/[0.03] px-4 py-3"
                  >
                    <span className="text-sm">{CUES[id].text}</span>
                    <span className="text-sm text-ink-2 tabular-nums">
                      {n} / {reps.length} reps
                    </span>
                  </motion.div>
                ))
              ) : (
                <div className="rounded-2xl border border-lime/20 bg-lime/5 px-4 py-6 text-center text-sm text-lime">
                  {reps.length ? "No form faults detected. Perfect reps!" : "Do a few reps to get feedback."}
                </div>
              )}
              <div className="mt-auto pt-4 text-xs leading-relaxed text-ink-3">
                Measured on this device: {result.perf.avgFps.toFixed(0)} fps average, {result.perf.medianInferMs.toFixed(1)} ms median /{" "}
                {result.perf.p95InferMs.toFixed(1)} ms p95 pose inference on {result.perf.delegate}, {result.perf.frames} frames.
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </motion.div>
  );
}
