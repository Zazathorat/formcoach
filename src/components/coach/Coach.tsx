"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, MotionGlobalConfig, motion, useReducedMotion } from "motion/react";
import confetti from "canvas-confetti";
import { toast } from "sonner";
import {
  Camera, Clapperboard, Pause, Play, Volume2, VolumeX, Square, RotateCcw, ArrowLeft, Dumbbell, Activity, Footprints,
  VideoOff, ScanLine, Sparkles,
} from "lucide-react";
import { CUES, CueId, EXERCISES, ExerciseId } from "@/lib/exercises";
import { RepCounter, sessionScore } from "@/lib/repCounter";
import { SpeechCoach } from "@/lib/speech";
import { drawSkeleton, Quality } from "@/lib/draw";
import { loadPose, LoadedPose, monoTs } from "@/lib/pose";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardContent, CardHeader, CardTitle, Skeleton } from "@/components/ui/card";
import { cn, springs } from "@/lib/utils";
import { CueStack, Perf, PerfChip, RepCounterDisplay, RomBar, ScoreRing } from "./hud";
import { SessionResult, Summary } from "./Summary";

type Source = "camera" | "demo";
type Stage = { kind: "setup" } | { kind: "live"; exercise: ExerciseId; source: Source } | { kind: "summary"; result: SessionResult };

const DEMO_SRC: Record<ExerciseId, string> = {
  squat: "/demo/squat.mp4",
  pushup: "/demo/pushup.mp4",
  curl: "/demo/curl.mp4",
};

const EX_META: Record<ExerciseId, { Icon: typeof Dumbbell; blurb: string; start: string; gradient: string }> = {
  squat: { Icon: Footprints, blurb: "Depth, knee tracking and chest position", start: "Stand tall, full body in frame", gradient: "from-[#7c5cff] to-[#22d3ee]" },
  pushup: { Icon: Activity, blurb: "Depth and a straight plank line", start: "Side-on plank, arms straight", gradient: "from-[#22d3ee] to-[#b5ff4d]" },
  curl: { Icon: Dumbbell, blurb: "Full range, pinned elbows, no swing", start: "Arms extended, side-on or 3/4", gradient: "from-[#f472b6] to-[#7c5cff]" },
};

// `?qa` disables animations so automated checks can drive the UI in
// background tabs, where requestAnimationFrame is throttled or paused.
if (typeof window !== "undefined" && new URLSearchParams(window.location.search).has("qa")) {
  MotionGlobalConfig.skipAnimations = true;
}

export default function Coach() {
  const [stage, setStage] = useState<Stage>({ kind: "setup" });
  const [lastPick, setLastPick] = useState<{ exercise: ExerciseId; source: Source }>({ exercise: "squat", source: "demo" });

  // Warm the model in the background so "Start" feels instant.
  useEffect(() => {
    const id = setTimeout(() => loadPose().catch(() => {}), 400);
    return () => clearTimeout(id);
  }, []);

  return (
    <AnimatePresence mode="wait">
      {stage.kind === "setup" && (
        <motion.div key="setup" exit={{ opacity: 0, y: -16 }} transition={{ duration: 0.2 }}>
          <Setup
            initial={lastPick}
            onStart={(exercise, source) => {
              setLastPick({ exercise, source });
              setStage({ kind: "live", exercise, source });
            }}
          />
        </motion.div>
      )}
      {stage.kind === "live" && (
        <motion.div key={`live-${stage.exercise}-${stage.source}`} exit={{ opacity: 0, scale: 0.98 }} transition={{ duration: 0.2 }}>
          <Live
            exercise={stage.exercise}
            source={stage.source}
            onExit={() => setStage({ kind: "setup" })}
            onSwitchToDemo={() => setStage({ kind: "live", exercise: stage.exercise, source: "demo" })}
            onEnd={(result) => setStage({ kind: "summary", result })}
          />
        </motion.div>
      )}
      {stage.kind === "summary" && (
        <motion.div key="summary" exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
          <Summary
            result={stage.result}
            onAgain={() => setStage({ kind: "live", exercise: stage.result.exercise, source: stage.result.source })}
            onBack={() => setStage({ kind: "setup" })}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ───────────────────────────── Setup ───────────────────────────── */

const list = { hidden: {}, show: { transition: { staggerChildren: 0.08, delayChildren: 0.05 } } };
const rise = { hidden: { opacity: 0, y: 26, scale: 0.96 }, show: { opacity: 1, y: 0, scale: 1, transition: springs.gentle } };

function Setup({ initial, onStart }: { initial: { exercise: ExerciseId; source: Source }; onStart: (e: ExerciseId, s: Source) => void }) {
  const reduce = useReducedMotion();
  const [ex, setEx] = useState<ExerciseId>(initial.exercise);
  return (
    <motion.div variants={list} initial="hidden" animate="show" className="mx-auto w-full max-w-5xl px-4 pb-24 pt-6 sm:px-6">
      <motion.div variants={rise} className="mb-8 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 text-sm text-ink-2 hover:text-ink">
          <ArrowLeft className="size-4" /> Home
        </Link>
        <Badge>
          <span className="size-1.5 rounded-full bg-lime shadow-[0_0_8px_#b5ff4d]" /> Runs 100% on your device
        </Badge>
      </motion.div>
      <motion.h1 variants={rise} className="font-display text-4xl font-bold tracking-tight sm:text-5xl">
        Pick your <span className="text-gradient">exercise</span>
      </motion.h1>
      <motion.p variants={rise} className="mt-3 max-w-xl text-ink-2">
        FormCoach tracks 33 body landmarks, counts every rep and calls out form faults as they happen.
      </motion.p>

      <motion.div variants={list} className="mt-8 grid gap-4 sm:grid-cols-3" role="radiogroup" aria-label="Exercise">
        {(Object.keys(EXERCISES) as ExerciseId[]).map((id) => {
          const meta = EX_META[id];
          const selected = ex === id;
          return (
            <motion.button
              key={id}
              variants={rise}
              role="radio"
              aria-checked={selected}
              onClick={() => setEx(id)}
              whileHover={reduce ? undefined : { y: -6, scale: 1.02 }}
              whileTap={reduce ? undefined : { scale: 0.97 }}
              transition={springs.bouncy}
              className={cn(
                "glass relative isolate overflow-hidden rounded-3xl p-5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand-2",
                selected ? "border-white/25 bg-white/[0.07]" : "hover:border-white/15",
              )}
            >
              {selected && (
                <motion.div
                  layoutId="ex-glow"
                  className={cn("pointer-events-none absolute inset-0 -z-10 bg-gradient-to-br", meta.gradient)}
                  style={{ opacity: 0.16 }}
                  transition={springs.snappy}
                />
              )}
              <div className={cn("grid size-12 place-items-center rounded-2xl bg-gradient-to-br text-black", meta.gradient)}>
                <meta.Icon className="size-6" />
              </div>
              <div className="mt-5 flex items-center justify-between">
                <h3 className="font-display text-xl font-bold">{EXERCISES[id].name}</h3>
                <motion.span
                  className={cn("size-5 rounded-full border-2", selected ? "border-lime bg-lime" : "border-white/25")}
                  animate={selected && !reduce ? { scale: [1, 1.3, 1] } : { scale: 1 }}
                  transition={springs.bouncy}
                />
              </div>
              <p className="mt-1.5 text-sm text-ink-2">{meta.blurb}</p>
              <p className="mt-4 text-xs text-ink-3">Start: {meta.start}</p>
            </motion.button>
          );
        })}
      </motion.div>

      <motion.div variants={rise} className="mt-8 grid gap-4 sm:grid-cols-2">
        <Card className="p-6">
          <div className="flex items-center gap-3">
            <div className="grid size-11 place-items-center rounded-2xl bg-white/5">
              <Camera className="size-5 text-brand-2" />
            </div>
            <div>
              <h3 className="font-semibold">Use my webcam</h3>
              <p className="text-sm text-ink-2">Video never leaves your browser.</p>
            </div>
          </div>
          <Button className="mt-5 w-full" size="lg" onClick={() => onStart(ex, "camera")}>
            <Camera /> Start training
          </Button>
        </Card>
        <Card className="p-6">
          <div className="flex items-center gap-3">
            <div className="grid size-11 place-items-center rounded-2xl bg-white/5">
              <Clapperboard className="size-5 text-lime" />
            </div>
            <div>
              <h3 className="font-semibold">No camera? Watch the demo</h3>
              <p className="text-sm text-ink-2">Runs the same model on a sample clip.</p>
            </div>
          </div>
          <Button variant="glass" className="mt-5 w-full" size="lg" onClick={() => onStart(ex, "demo")}>
            <Play /> Run demo
          </Button>
        </Card>
      </motion.div>
    </motion.div>
  );
}

/* ───────────────────────────── Live ───────────────────────────── */

interface Hud {
  reps: number;
  angle: number;
  progress: number;
  cues: CueId[];
  ready: boolean;
  inRep: boolean;
  quality: Quality;
  seen: boolean;
  score: number;
}

const EMPTY_HUD: Hud = { reps: 0, angle: NaN, progress: 0, cues: [], ready: false, inRep: false, quality: "idle", seen: false, score: 0 };

type LoadState =
  | { kind: "loading"; stage: string }
  | { kind: "ready" }
  | { kind: "error"; title: string; detail: string; canDemo: boolean };

const WARMUP_FRAMES = 5;

function percentile(xs: number[], p: number) {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
}

function Live({
  exercise,
  source,
  onExit,
  onEnd,
  onSwitchToDemo,
}: {
  exercise: ExerciseId;
  source: Source;
  onExit: () => void;
  onEnd: (r: SessionResult) => void;
  onSwitchToDemo: () => void;
}) {
  const reduce = useReducedMotion();
  const cfg = EXERCISES[exercise];
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const counterRef = useRef(new RepCounter(cfg));
  const coachRef = useRef(new SpeechCoach());
  const poseRef = useRef<LoadedPose | null>(null);
  const pausedRef = useRef(false);
  const startedAt = useRef(0);
  const inferTimes = useRef<number[]>([]);
  const frameCount = useRef(0);
  const fpsHistory = useRef<number[]>([]);

  const [load, setLoad] = useState<LoadState>({ kind: "loading", stage: "Warming up" });
  const [hud, setHud] = useState<Hud>(EMPTY_HUD);
  const [perf, setPerf] = useState<Perf>({ fps: 0, inferMs: 0, delegate: "--", frameMs: 0 });
  const [paused, setPaused] = useState(false);
  const [voice, setVoice] = useState(true);
  const [aspect, setAspect] = useState(16 / 9);
  const [goodTick, setGoodTick] = useState(0);
  const mirrored = source === "camera";

  // 1) Load model + media.
  useEffect(() => {
    let cancelled = false;
    let stream: MediaStream | null = null;
    (async () => {
      try {
        const posePromise = loadPose((s) => !cancelled && setLoad({ kind: "loading", stage: s }));
        const v = videoRef.current!;
        if (source === "camera") {
          if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error("Camera API unavailable"), { name: "NotSupportedError" });
          setLoad({ kind: "loading", stage: "Waiting for camera permission" });
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
            audio: false,
          });
          if (cancelled) return;
          v.srcObject = stream;
        } else {
          v.src = DEMO_SRC[exercise];
          v.loop = true;
        }
        v.muted = true;
        v.playsInline = true;
        await new Promise<void>((res, rej) => {
          if (v.readyState >= 2) return res();
          v.onloadeddata = () => res();
          v.onerror = () => rej(new Error("Video failed to load"));
        });
        await v.play().catch(() => {});
        setAspect(v.videoWidth / v.videoHeight || 16 / 9);
        setLoad({ kind: "loading", stage: "Loading pose model" });
        poseRef.current = await posePromise;
        if (cancelled) return;
        // Warm the model at the video's own resolution (shader compile can take
        // ~1 s on first use) and restart the demo clip, so its first rep isn't
        // missed while loading.
        if (source === "demo") {
          v.pause();
          v.currentTime = 0;
          await new Promise((r) => v.addEventListener("seeked", r, { once: true }));
          poseRef.current.landmarker.detectForVideo(v, monoTs());
          if (cancelled) return;
          await v.play().catch(() => {});
        } else {
          poseRef.current.landmarker.detectForVideo(v, monoTs());
        }
        startedAt.current = performance.now();
        setPerf((p) => ({ ...p, delegate: poseRef.current!.delegate }));
        setLoad({ kind: "ready" });
        toast.success(`${cfg.name} tracking is live`, {
          description: `Pose model ready on ${poseRef.current.delegate} in ${(poseRef.current.loadMs / 1000).toFixed(1)} s`,
        });
      } catch (e) {
        if (cancelled) return;
        const err = e as Error;
        const denied = err.name === "NotAllowedError" || err.name === "SecurityError";
        const missing = err.name === "NotFoundError" || err.name === "OverconstrainedError";
        setLoad({
          kind: "error",
          title: denied ? "Camera permission was blocked" : missing ? "No camera found" : source === "camera" ? "Couldn't start the camera" : "Couldn't start the demo",
          detail: denied
            ? "Allow camera access in your browser's address bar, or try the demo video instead."
            : missing
              ? "Plug in a webcam, or watch FormCoach work on the bundled demo clip."
              : err.message || "Something went wrong while loading.",
          canDemo: source === "camera",
        });
      }
    })();
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
      if (typeof window !== "undefined") window.speechSynthesis?.cancel();
    };
  }, [source, exercise, cfg.name]);

  useEffect(() => {
    coachRef.current.enabled = voice;
    if (!voice) window.speechSynthesis?.cancel();
  }, [voice]);

  // 2) Inference + render loop.
  useEffect(() => {
    if (load.kind !== "ready") return;
    const v = videoRef.current!;
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    const counter = counterRef.current;
    const coach = coachRef.current;
    let raf = 0;
    let rvfc = 0;
    let stopped = false;
    let lastVideoTime = -1;
    const hasRvfc = "requestVideoFrameCallback" in HTMLVideoElement.prototype;
    const schedule = () => {
      if (stopped) return;
      if (hasRvfc) rvfc = v.requestVideoFrameCallback(() => tick());
      else raf = requestAnimationFrame(tick);
    };
    let fpsFrames = 0;
    let fpsStart = performance.now();
    let inferEma = 0;
    let frameEma = 0;
    let lastHud = 0;
    let lastSeen = 0;
    let flashUntil = 0;
    let flashQuality: Quality = "good";

    const tick = () => {
      schedule();
      // With requestVideoFrameCallback each call is a genuinely new decoded
      // frame; the rAF fallback dedupes on currentTime instead.
      if (pausedRef.current || v.readyState < 2) return;
      if (!hasRvfc) {
        if (v.currentTime === lastVideoTime) return;
        lastVideoTime = v.currentTime;
      }
      const pose = poseRef.current!;
      if (canvas.width !== v.videoWidth) {
        canvas.width = v.videoWidth;
        canvas.height = v.videoHeight;
      }
      const f0 = performance.now();
      const res = pose.landmarker.detectForVideo(v, monoTs());
      const f1 = performance.now();
      const lms = res.landmarks?.[0];
      const metrics = lms ? cfg.measure(lms, v.videoWidth / v.videoHeight, res.worldLandmarks?.[0]) : null;
      const events = counter.update(metrics, f0);
      if (metrics) lastSeen = f0;

      // Feedback: speech + celebration.
      const repEv = events.find((e) => e.type === "rep");
      if (repEv && repEv.type === "rep") {
        const r = repEv.rep;
        const fault = r.issues[0];
        coach.say(`rep-${r.index}`, fault ? `${r.index}. ${CUES[fault].speech}` : `${r.index}`, { force: true });
        flashQuality = r.issues.length ? (r.issues.length > 1 ? "bad" : "warn") : "good";
        flashUntil = f0 + 450;
        if (!r.issues.length) setGoodTick((g) => g + 1);
        if (r.index % 5 === 0) {
          toast(`${r.index} reps!`, { description: `Session form score ${sessionScore(counter.history)}. Keep it up.`, icon: "🔥" });
          if (!reduce) confetti({ particleCount: 70, spread: 75, startVelocity: 38, origin: { y: 0.35 }, colors: ["#b5ff4d", "#7c5cff", "#22d3ee"] });
        }
      } else {
        for (const e of events) {
          if (e.type === "cue" && e.cue !== "good_rep") coach.cue(e.cue);
        }
      }

      const st = counter.state;
      let quality: Quality = !metrics ? "idle" : st.activeCues.length >= 2 ? "bad" : st.activeCues.length === 1 ? "warn" : "good";
      if (f0 < flashUntil) quality = flashQuality;
      const focus = metrics ? cfg.focus(metrics.side) : undefined;
      drawSkeleton(ctx, lms ?? [], { quality, focus, angle: st.angle, mirrored });
      const f2 = performance.now();

      // Perf accounting (first frames at a new resolution are warm-up).
      const inf = f1 - f0;
      frameCount.current++;
      if (frameCount.current <= WARMUP_FRAMES) return;
      inferTimes.current.push(inf);
      inferEma = inferEma ? inferEma * 0.9 + inf * 0.1 : inf;
      frameEma = frameEma ? frameEma * 0.9 + (f2 - f0) * 0.1 : f2 - f0;
      fpsFrames++;
      if (f2 - fpsStart >= 1000) {
        const fps = (fpsFrames * 1000) / (f2 - fpsStart);
        // Only windows where frames actually flowed (not paused) count.
        if (f2 - fpsStart < 2000) fpsHistory.current.push(fps);
        setPerf({ fps, inferMs: inferEma, frameMs: frameEma, delegate: pose.delegate });
        (window as unknown as { __formcoachPerf: unknown }).__formcoachPerf = {
          fps, inferEma, frameEma, delegate: pose.delegate, frames: frameCount.current,
          p50: percentile(inferTimes.current, 50), p95: percentile(inferTimes.current, 95),
        };
        fpsFrames = 0;
        fpsStart = f2;
      }

      if (repEv || f2 - lastHud > 66) {
        lastHud = f2;
        setHud({
          reps: st.reps,
          angle: st.angle,
          progress: st.progress,
          cues: st.activeCues,
          ready: st.ready,
          inRep: st.inRep,
          quality,
          seen: f0 - lastSeen < 800,
          score: sessionScore(counter.history),
        });
      }
    };
    schedule();

    // Benchmark hook (used for the README numbers): n back-to-back runs of the
    // full per-frame pipeline on the current video frame. Inference is
    // synchronous, so this is unaffected by rAF throttling in background tabs.
    (window as unknown as { __formcoachBench: unknown }).__formcoachBench = (n = 100) => {
      const pose = poseRef.current!;
      const scratch = new RepCounter(cfg);
      const inf: number[] = [];
      const total: number[] = [];
      for (let i = 0; i < n; i++) {
        const a = performance.now();
        const r = pose.landmarker.detectForVideo(v, monoTs());
        const b = performance.now();
        const l = r.landmarks?.[0];
        const m = l ? cfg.measure(l, v.videoWidth / v.videoHeight, r.worldLandmarks?.[0]) : null;
        scratch.update(m, a);
        drawSkeleton(ctx, l ?? [], { quality: "good", focus: m ? cfg.focus(m.side) : undefined, angle: m?.primary, mirrored });
        inf.push(b - a);
        total.push(performance.now() - a);
      }
      const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
      return {
        n,
        delegate: pose.delegate,
        resolution: `${v.videoWidth}x${v.videoHeight}`,
        inferP50: percentile(inf, 50),
        inferP95: percentile(inf, 95),
        inferMean: mean(inf),
        pipelineP50: percentile(total, 50),
        pipelineP95: percentile(total, 95),
        maxFps: 1000 / percentile(total, 50),
        modelLoadMs: pose.loadMs,
        gpu: (() => {
          const gl = document.createElement("canvas").getContext("webgl2");
          const ext = gl?.getExtension("WEBGL_debug_renderer_info");
          return ext && gl ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "unknown";
        })(),
      };
    };
    // Deterministic replay (QA hook): seek through the clip at `fps` and run the
    // exact counting pipeline on every frame, independent of playback timing.
    (window as unknown as { __formcoachReplay: unknown }).__formcoachReplay = async (fps = 24, use2D = false) => {
      const pose = poseRef.current!;
      const c = new RepCounter(cfg);
      const wasPaused = pausedRef.current;
      pausedRef.current = true;
      v.pause();
      let seen = 0, frames = 0, minA = Infinity, maxA = -Infinity;
      const series: number[] = [];
      const valueLog: Record<string, number>[] = [];
      for (let t = 0; t < v.duration; t += 1 / fps) {
        v.currentTime = t;
        await new Promise((r) => v.addEventListener("seeked", r, { once: true }));
        const r = pose.landmarker.detectForVideo(v, monoTs());
        const l = r.landmarks?.[0];
        const m = l ? cfg.measure(l, v.videoWidth / v.videoHeight, use2D ? undefined : r.worldLandmarks?.[0]) : null;
        if (m) {
          seen++;
          minA = Math.min(minA, m.primary);
          maxA = Math.max(maxA, m.primary);
        }
        series.push(m ? Math.round(m.primary) : -1);
        if (m && frames % 6 === 0) {
          valueLog.push({
            t: +t.toFixed(2),
            ...Object.fromEntries(Object.entries(m.values).map(([k, x]) => [k, +x.toFixed(2)])),
            ankleVis: +(((l![27].visibility ?? 0) + (l![28].visibility ?? 0)) / 2).toFixed(2),
          });
        }
        c.update(m, t * 1000);
        frames++;
      }
      pausedRef.current = wasPaused;
      if (!wasPaused) v.play().catch(() => {});
      return {
        frames, poseFoundPct: Math.round((seen / frames) * 100), minAngle: minA, maxAngle: maxA, series: series.join(","), values: valueLog,
        reps: c.history.map((r) => ({ i: r.index, score: r.score, min: Math.round(r.minAngle), issues: r.issues })),
      };
    };
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      if (hasRvfc) v.cancelVideoFrameCallback(rvfc);
    };
  }, [load.kind, cfg, mirrored, reduce]);

  const togglePause = useCallback(() => {
    const v = videoRef.current;
    pausedRef.current = !pausedRef.current;
    setPaused(pausedRef.current);
    if (v && source === "demo") {
      if (pausedRef.current) v.pause();
      else v.play().catch(() => {});
    }
  }, [source]);

  const reset = () => {
    counterRef.current.reset();
    inferTimes.current = [];
    fpsHistory.current = [];
    frameCount.current = 0;
    startedAt.current = performance.now();
    setHud(EMPTY_HUD);
    toast("Counter reset");
  };

  const end = () => {
    const c = counterRef.current;
    const times = inferTimes.current;
    const dur = performance.now() - startedAt.current;
    onEnd({
      exercise,
      reps: [...c.history],
      samples: [...c.samples],
      durationMs: dur,
      source,
      perf: {
        medianInferMs: percentile(times, 50),
        p95InferMs: percentile(times, 95),
        avgFps: fpsHistory.current.length
          ? fpsHistory.current.reduce((s, x) => s + x, 0) / fpsHistory.current.length
          : dur > 0
            ? (frameCount.current * 1000) / dur
            : 0,
        delegate: poseRef.current?.delegate ?? "--",
        frames: frameCount.current,
      },
    });
  };

  const ready = load.kind === "ready";
  const hint = !hud.seen
    ? "Step back so your whole body is in frame"
    : !hud.ready
      ? `Get into the start position: ${EX_META[exercise].start.toLowerCase()}`
      : null;

  return (
    <div className="mx-auto w-full max-w-7xl px-3 pb-16 pt-4 sm:px-6">
      <div className="mb-4 flex items-center justify-between gap-2">
        <Button variant="ghost" size="sm" onClick={onExit}>
          <ArrowLeft /> Exercises
        </Button>
        <div className="flex items-center gap-2">
          <Badge className="hidden sm:inline-flex">
            {source === "demo" ? <Clapperboard className="size-3" /> : <Camera className="size-3" />}
            {source === "demo" ? "Demo video" : "Webcam"}
          </Badge>
          <Badge>{cfg.name}</Badge>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Video stage */}
        <motion.div
          initial={reduce ? false : { opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={springs.gentle}
          className="glass relative overflow-hidden rounded-3xl"
        >
          <div className="relative mx-auto max-h-[72vh] w-full bg-black/60" style={{ aspectRatio: String(aspect), maxWidth: `calc(72vh * ${aspect})` }}>
            <div className="absolute inset-0" style={{ transform: mirrored ? "scaleX(-1)" : undefined }}>
              <video ref={videoRef} className="absolute inset-0 h-full w-full object-cover" playsInline muted />
              <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
            </div>

            {ready && (
              <div className="absolute left-3 top-3">
                <PerfChip perf={perf} />
              </div>
            )}

            <AnimatePresence>
              {ready && hint && (
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 12 }}
                  transition={springs.bouncy}
                  className="absolute inset-x-0 bottom-4 mx-auto flex w-fit max-w-[90%] items-center gap-2 rounded-full border border-white/10 bg-black/65 px-4 py-2 text-sm backdrop-blur-md"
                >
                  <ScanLine className="size-4 text-brand-2" /> {hint}
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {paused && ready && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 grid place-items-center bg-black/50 backdrop-blur-sm">
                  <div className="flex items-center gap-2 text-lg font-medium">
                    <Pause className="size-5" /> Paused
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {load.kind === "loading" && (
                <motion.div exit={{ opacity: 0 }} className="absolute inset-0 grid place-items-center bg-[#07080d]/80 backdrop-blur-sm">
                  <div className="flex w-64 flex-col items-center gap-4 text-center">
                    <motion.div
                      className="grid size-14 place-items-center rounded-2xl bg-gradient-to-br from-brand to-brand-2"
                      animate={reduce ? undefined : { rotate: [0, 8, -8, 0], scale: [1, 1.06, 1] }}
                      transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
                    >
                      <Sparkles className="size-6 text-white" />
                    </motion.div>
                    <div className="text-sm font-medium">{load.stage}…</div>
                    <Skeleton className="h-2 w-full rounded-full" />
                    <div className="text-xs text-ink-3">First load downloads a 5.8 MB model, cached afterwards.</div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {load.kind === "error" && (
              <div className="absolute inset-0 grid place-items-center bg-[#07080d]/90 p-6">
                <motion.div initial={reduce ? false : { scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={springs.bouncy} className="max-w-sm text-center">
                  <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-bad/15">
                    <VideoOff className="size-6 text-[#ff6b6b]" />
                  </div>
                  <h3 className="mt-4 text-lg font-semibold">{load.title}</h3>
                  <p className="mt-2 text-sm text-ink-2">{load.detail}</p>
                  <div className="mt-5 flex justify-center gap-2">
                    {load.canDemo && (
                      <Button variant="lime" onClick={onSwitchToDemo}>
                        <Play /> Try the demo
                      </Button>
                    )}
                    <Button variant="glass" onClick={onExit}>
                      Back
                    </Button>
                  </div>
                </motion.div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3">
            <div className="flex items-center gap-2">
              <Button variant="glass" size="icon" onClick={togglePause} disabled={!ready} aria-label={paused ? "Resume" : "Pause"}>
                {paused ? <Play /> : <Pause />}
              </Button>
              <Button variant="glass" size="icon" onClick={() => setVoice((v) => !v)} aria-label={voice ? "Mute voice coach" : "Unmute voice coach"} aria-pressed={voice}>
                {voice ? <Volume2 /> : <VolumeX />}
              </Button>
              <Button variant="glass" size="icon" onClick={reset} disabled={!ready} aria-label="Reset counter">
                <RotateCcw />
              </Button>
            </div>
            <Button variant="lime" onClick={end} disabled={!ready}>
              <Square className="!size-3.5 fill-current" /> End session
            </Button>
          </div>
        </motion.div>

        {/* Side panel */}
        <motion.div
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 lg:content-start"
          initial="hidden"
          animate="show"
          variants={{ hidden: {}, show: { transition: { staggerChildren: 0.08, delayChildren: 0.1 } } }}
        >
          <motion.div variants={{ hidden: { opacity: 0, x: 30 }, show: { opacity: 1, x: 0, transition: springs.gentle } }}>
            <Card>
              <CardHeader>
                <CardTitle>Reps</CardTitle>
                <span className={cn("text-xs font-medium", hud.inRep ? "text-brand-2" : "text-ink-3")}>{hud.inRep ? "In rep" : hud.ready ? "Ready" : "Waiting"}</span>
              </CardHeader>
              <CardContent className="pt-0">
                {ready ? <RepCounterDisplay reps={hud.reps} quality={hud.quality} /> : <Skeleton className="mx-auto my-4 h-20 w-24" />}
                <RomBar progress={hud.progress} active={hud.inRep} />
                <div className="mt-3 flex items-center justify-between text-xs text-ink-3">
                  <span>{cfg.joint} angle</span>
                  <span className="font-mono text-sm text-ink tabular-nums">{Number.isFinite(hud.angle) ? `${Math.round(hud.angle)}°` : "--"}</span>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div variants={{ hidden: { opacity: 0, x: 30 }, show: { opacity: 1, x: 0, transition: springs.gentle } }}>
            <Card>
              <CardHeader>
                <CardTitle>Form score</CardTitle>
              </CardHeader>
              <CardContent className="flex items-center gap-5">
                <ScoreRing score={hud.score} size={112} empty={!hud.reps} />
                <p className="text-sm text-ink-2">Each rep starts at 100. Missing depth costs 25, each form fault costs 20.</p>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div className="sm:col-span-2 lg:col-span-1" variants={{ hidden: { opacity: 0, x: 30 }, show: { opacity: 1, x: 0, transition: springs.gentle } }}>
            <Card>
              <CardHeader>
                <CardTitle>Live feedback</CardTitle>
                {voice && <span className="flex items-center gap-1 text-xs text-ink-3"><Volume2 className="size-3" /> Voice on</span>}
              </CardHeader>
              <CardContent>
                {ready && hud.seen ? (
                  <CueStack cues={hud.cues} lastGood={goodTick} />
                ) : (
                  <div className="flex flex-col gap-2">
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-3/4" />
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>
        </motion.div>
      </div>
    </div>
  );
}
