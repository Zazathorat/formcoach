import { Ema } from "./geometry";
import { CueId, ExerciseConfig, Metrics, Phase } from "./exercises";

export interface RepRecord {
  index: number;
  /** 0..100 */
  score: number;
  /** Deepest primary angle reached during the rep (degrees). */
  minAngle: number;
  /** Timestamp of the deepest point. */
  minAt: number;
  durationMs: number;
  issues: CueId[];
  endedAt: number;
}

export interface AngleSample {
  t: number;
  angle: number;
}

export type CounterEvent =
  | { type: "rep"; rep: RepRecord }
  | { type: "cue"; cue: CueId }
  | { type: "partial"; minAngle: number };

export interface CounterState {
  reps: number;
  phase: Phase;
  /** Smoothed primary angle, NaN when the body is not visible. */
  angle: number;
  /** 0 at lockout, 1 at full depth. Drives the range-of-motion bar. */
  progress: number;
  /** Has the user been seen at the lockout position yet? */
  ready: boolean;
  inRep: boolean;
  activeCues: CueId[];
}

/** Frames a fault must persist before it is reported (debounces jitter). */
export const FAULT_FRAMES = 4;
/** Penalty per distinct form fault in a rep. */
export const FAULT_PENALTY = 20;
/** Penalty for not reaching target depth. */
export const DEPTH_PENALTY = 25;

/**
 * Joint-angle state machine:
 *
 *   rest (angle > restAbove) ──angle drops──▶ in-rep
 *   in-rep ──angle < activeBelow──▶ active (bottom reached)
 *   active ──angle > restAbove──▶ rest  ⇒  rep counted
 *   in-rep (never reached bottom) ──angle > restAbove──▶ rest ⇒ partial rep, not counted
 *
 * Hysteresis between restAbove and activeBelow prevents double counting
 * from landmark jitter.
 */
export class RepCounter {
  private ema = new Ema(0.4);
  private reps: RepRecord[] = [];
  private phase: Phase = "rest";
  private ready = false;
  private inRep = false;
  private repStart = 0;
  private repMin = Infinity;
  private repMinAt = 0;
  private repIssues = new Set<CueId>();
  private streaks = new Map<CueId, number>();
  private active = new Set<CueId>();
  private angle = NaN;
  private baseline: Record<string, number> = {};
  readonly samples: AngleSample[] = [];

  constructor(readonly config: ExerciseConfig) {}

  /** Feed one frame. `metrics` is null when no confident pose was found. */
  update(metrics: Metrics | null, t: number): CounterEvent[] {
    const events: CounterEvent[] = [];
    if (!metrics || !Number.isFinite(metrics.primary)) {
      this.angle = NaN;
      this.active.clear();
      this.streaks.clear();
      return events;
    }
    const c = this.config;
    const a = this.ema.next(metrics.primary);
    this.angle = a;
    this.samples.push({ t, angle: a });

    if (!this.ready) {
      if (a > c.restAbove) this.ready = true;
      else return events;
    }

    // Learn the user's own lockout-position values (stance width etc.).
    if (!this.inRep && a > c.restAbove) {
      for (const [k, v] of Object.entries(metrics.values)) {
        if (!Number.isFinite(v)) continue;
        const prev = this.baseline[k];
        this.baseline[k] = prev === undefined ? v : prev * 0.9 + v * 0.1;
      }
    }

    // Enter a rep once the user clearly leaves the lockout position.
    if (!this.inRep && a < c.restAbove - 10) {
      this.inRep = true;
      this.repStart = t;
      this.repMin = a;
      this.repMinAt = t;
      this.repIssues.clear();
    }
    if (this.inRep && a < this.repMin) {
      this.repMin = a;
      this.repMinAt = t;
    }

    if (this.phase === "rest" && a < c.activeBelow) this.phase = "active";

    // Form checks with per-cue debouncing.
    for (const check of c.checks) {
      const bad = check.test(metrics, this.phase, this.inRep, this.baseline);
      const n = bad ? (this.streaks.get(check.cue) ?? 0) + 1 : 0;
      this.streaks.set(check.cue, n);
      if (n >= FAULT_FRAMES) {
        if (!this.active.has(check.cue)) events.push({ type: "cue", cue: check.cue });
        this.active.add(check.cue);
        if (this.inRep) this.repIssues.add(check.cue);
      } else {
        this.active.delete(check.cue);
      }
    }

    if (a > c.restAbove && this.inRep) {
      if (this.phase === "active") {
        const issues = [...this.repIssues];
        const depthOk = this.repMin <= c.targetDepth;
        if (!depthOk) issues.push(c.depthCue);
        const rep: RepRecord = {
          index: this.reps.length + 1,
          score: scoreRep(issues.filter((i) => i !== c.depthCue).length, depthOk),
          minAngle: this.repMin,
          minAt: this.repMinAt,
          durationMs: t - this.repStart,
          issues,
          endedAt: t,
        };
        this.reps.push(rep);
        events.push({ type: "rep", rep });
        events.push({ type: "cue", cue: issues.length ? issues[0] : "good_rep" });
      } else if (this.repMin < c.restAbove - 25) {
        // Real attempt that never reached the bottom threshold.
        events.push({ type: "partial", minAngle: this.repMin });
        events.push({ type: "cue", cue: c.depthCue });
      }
      this.inRep = false;
      this.phase = "rest";
      this.repMin = Infinity;
      this.repIssues.clear();
    }
    return events;
  }

  get state(): CounterState {
    const c = this.config;
    const progress = Number.isFinite(this.angle)
      ? Math.min(1, Math.max(0, (c.restAbove - this.angle) / (c.restAbove - c.targetDepth)))
      : 0;
    return {
      reps: this.reps.length,
      phase: this.phase,
      angle: this.angle,
      progress,
      ready: this.ready,
      inRep: this.inRep,
      activeCues: [...this.active],
    };
  }

  get history(): readonly RepRecord[] {
    return this.reps;
  }

  reset() {
    this.ema.reset();
    this.reps = [];
    this.phase = "rest";
    this.ready = false;
    this.inRep = false;
    this.repMin = Infinity;
    this.repIssues.clear();
    this.streaks.clear();
    this.active.clear();
    this.angle = NaN;
    this.baseline = {};
    this.samples.length = 0;
  }
}

export function scoreRep(faults: number, depthOk: boolean): number {
  return Math.max(0, 100 - faults * FAULT_PENALTY - (depthOk ? 0 : DEPTH_PENALTY));
}

/** Session form score = mean rep score, rounded. 0 when there are no reps. */
export function sessionScore(reps: readonly RepRecord[]): number {
  if (!reps.length) return 0;
  return Math.round(reps.reduce((s, r) => s + r.score, 0) / reps.length);
}
