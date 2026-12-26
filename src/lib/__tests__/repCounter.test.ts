import { describe, expect, it } from "vitest";
import { EXERCISES, Metrics } from "../exercises";
import { DEPTH_PENALTY, FAULT_PENALTY, RepCounter, scoreRep, sessionScore } from "../repCounter";

const m = (primary: number, values: Record<string, number> = {}): Metrics => ({
  primary,
  side: "left",
  visibility: 1,
  values: { torsoLean: 10, frontal: 0, kneeRatio: 1, bodyLine: 175, bodyTilt: 80, upperArm: 10, ...values },
});

/** Linear interpolation of an angle trajectory through waypoints, `steps` frames per leg. */
function trace(points: number[], steps = 12): number[] {
  const out: number[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    for (let s = 0; s < steps; s++) out.push(points[i] + ((points[i + 1] - points[i]) * s) / steps);
  }
  out.push(points[points.length - 1]);
  return out;
}

type Values = Record<string, number> | ((angle: number) => Record<string, number>);

function run(counter: RepCounter, angles: number[], values?: Values, t0 = 0) {
  const events = [];
  let t = t0;
  for (const a of angles) {
    events.push(...counter.update(m(a, typeof values === "function" ? values(a) : values), t));
    t += 33;
  }
  return events;
}

describe("RepCounter — squat", () => {
  it("counts full-depth reps", () => {
    const c = new RepCounter(EXERCISES.squat);
    run(c, trace([175, 80, 175, 80, 175, 80, 175]));
    expect(c.state.reps).toBe(3);
    expect(c.history.every((r) => r.score === 100)).toBe(true);
    expect(c.history.every((r) => r.issues.length === 0)).toBe(true);
  });

  it("does not count until the user has been seen standing", () => {
    const c = new RepCounter(EXERCISES.squat);
    // Starts already squatting (e.g. walked into frame low): first ascent only arms the counter.
    run(c, trace([90, 175, 80, 175]));
    expect(c.state.reps).toBe(1);
  });

  it("flags shallow reps that pass the bottom threshold but miss target depth", () => {
    const c = new RepCounter(EXERCISES.squat);
    run(c, trace([175, 105, 175]));
    expect(c.state.reps).toBe(1);
    expect(c.history[0].issues).toContain("go_deeper");
    expect(c.history[0].score).toBe(100 - DEPTH_PENALTY);
  });

  it("does not count a half rep, but emits a partial event and depth cue", () => {
    const c = new RepCounter(EXERCISES.squat);
    // Raw dip to 112°; the EMA-smoothed angle bottoms out around 119°, above
    // the 115° bottom threshold but deep enough to count as an attempt.
    const ev = run(c, trace([175, 112, 175]));
    expect(c.state.reps).toBe(0);
    expect(ev.some((e) => e.type === "partial")).toBe(true);
    expect(ev.some((e) => e.type === "cue" && e.cue === "go_deeper")).toBe(true);
  });

  it("ignores small jitter around the top", () => {
    const c = new RepCounter(EXERCISES.squat);
    const jitter = Array.from({ length: 120 }, (_, i) => 168 + Math.sin(i) * 6);
    const ev = run(c, jitter);
    expect(c.state.reps).toBe(0);
    expect(ev).toHaveLength(0);
  });

  it("hysteresis: oscillating around the bottom threshold counts once", () => {
    const c = new RepCounter(EXERCISES.squat);
    run(c, trace([175, 90, 120, 90, 120, 90, 175]));
    expect(c.state.reps).toBe(1);
  });

  it("detects knees caving relative to the user's own stance and deducts score", () => {
    const c = new RepCounter(EXERCISES.squat);
    // Knees as wide as ankles when standing, collapsing to 60% when bent.
    const ev = run(c, trace([175, 85, 175]), (a) => ({ frontal: 1, kneeRatio: a < 140 ? 0.6 : 1 }));
    expect(ev.some((e) => e.type === "cue" && e.cue === "knees_caving")).toBe(true);
    expect(c.history[0].issues).toContain("knees_caving");
    expect(c.history[0].score).toBe(100 - FAULT_PENALTY);
  });

  it("wide stance that pushes knees out is not flagged (real demo-clip pattern)", () => {
    const c = new RepCounter(EXERCISES.squat);
    // Recorded: ratio ~0.62 standing (feet wider than knees), ~1.0 at the bottom.
    run(c, trace([175, 85, 175, 85, 175]), (a) => ({ frontal: 1, kneeRatio: 0.62 + ((175 - a) / 90) * 0.38 }));
    expect(c.history).toHaveLength(2);
    expect(c.history.every((r) => !r.issues.includes("knees_caving"))).toBe(true);
  });

  it("does not judge knee valgus from a side view", () => {
    const c = new RepCounter(EXERCISES.squat);
    run(c, trace([175, 85, 175]), { frontal: 0, kneeRatio: 0.3 });
    expect(c.history[0].issues).not.toContain("knees_caving");
  });

  it("detects excessive forward lean", () => {
    const c = new RepCounter(EXERCISES.squat);
    run(c, trace([175, 85, 175]), { torsoLean: 65 });
    expect(c.history[0].issues).toContain("chest_up");
  });

  it("clears state when the body leaves the frame", () => {
    const c = new RepCounter(EXERCISES.squat);
    run(c, trace([175, 85]));
    c.update(null, 9999);
    expect(Number.isNaN(c.state.angle)).toBe(true);
    expect(c.state.activeCues).toHaveLength(0);
  });

  it("records rep duration and minimum angle", () => {
    const c = new RepCounter(EXERCISES.squat);
    run(c, trace([175, 80, 175], 15));
    const r = c.history[0];
    expect(r.minAngle).toBeLessThan(95);
    expect(r.durationMs).toBeGreaterThan(500);
  });

  it("reset() clears everything", () => {
    const c = new RepCounter(EXERCISES.squat);
    run(c, trace([175, 80, 175]));
    c.reset();
    expect(c.state.reps).toBe(0);
    expect(c.samples).toHaveLength(0);
    expect(c.state.ready).toBe(false);
  });
});

describe("RepCounter — push-up", () => {
  it("counts reps and flags a sagging back", () => {
    const c = new RepCounter(EXERCISES.pushup);
    run(c, trace([170, 80, 170, 80, 170]));
    expect(c.state.reps).toBe(2);
    const bad = new RepCounter(EXERCISES.pushup);
    run(bad, trace([170, 80, 170]), { bodyLine: 140 });
    expect(bad.history[0].issues).toContain("back_straight");
  });
  it("asks to go lower on shallow push-ups", () => {
    const c = new RepCounter(EXERCISES.pushup);
    run(c, trace([170, 106, 170]));
    expect(c.history[0].issues).toContain("go_lower");
  });
});

describe("RepCounter — bicep curl", () => {
  it("counts curls and flags elbow drift and swinging", () => {
    const c = new RepCounter(EXERCISES.curl);
    run(c, trace([165, 40, 165, 40, 165]));
    expect(c.state.reps).toBe(2);
    const bad = new RepCounter(EXERCISES.curl);
    // Elbow drifts forward and torso swings back only while curling.
    run(bad, trace([165, 40, 165]), (a) => (a < 130 ? { upperArm: 50, torsoLean: 30 } : { upperArm: 10, torsoLean: 5 }));
    expect(bad.history[0].issues).toEqual(expect.arrayContaining(["elbows_pinned", "no_swing"]));
    expect(bad.history[0].score).toBe(100 - 2 * FAULT_PENALTY);
  });
  it("does not flag a constant posture offset (camera angle, seated lifter)", () => {
    const c = new RepCounter(EXERCISES.curl);
    // Real demo clip: ~20° torso lean and ~30° upper-arm angle even at rest.
    run(c, trace([165, 40, 165]), { upperArm: 32, torsoLean: 21 });
    expect(c.history[0].issues).toHaveLength(0);
  });
  it("asks for a fuller curl when the top is not reached", () => {
    const c = new RepCounter(EXERCISES.curl);
    run(c, trace([165, 84, 165]));
    expect(c.history[0].issues).toContain("curl_higher");
  });
});

describe("scoring", () => {
  it("scoreRep clamps at 0", () => {
    expect(scoreRep(0, true)).toBe(100);
    expect(scoreRep(10, false)).toBe(0);
  });
  it("sessionScore averages reps", () => {
    expect(sessionScore([])).toBe(0);
    const base = { index: 1, minAngle: 0, minAt: 0, durationMs: 0, issues: [], endedAt: 0 };
    expect(sessionScore([{ ...base, score: 100 }, { ...base, score: 75 }])).toBe(88);
  });
});
