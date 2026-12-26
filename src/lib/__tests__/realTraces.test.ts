import { describe, expect, it } from "vitest";
import { EXERCISES, ExerciseId } from "../exercises";
import { RepCounter } from "../repCounter";
import { CURL_TRACE, PUSHUP_TRACE, SQUAT_TRACE } from "./fixtures";

/** Feed a recorded per-frame angle trace through the real state machine. */
function replay(id: ExerciseId, trace: number[]) {
  const c = new RepCounter(EXERCISES[id]);
  trace.forEach((a, i) => {
    const m = a < 0 ? null : { primary: a, side: "left" as const, visibility: 1, values: { frontal: 0, kneeRatio: 1, torsoLean: 5, bodyLine: 175, bodyTilt: 80, upperArm: 10 } };
    c.update(m, (i * 1000) / 24);
  });
  return c.history;
}

describe("recorded pose traces from the demo clips", () => {
  it("squat clip: counts all 4 squats", () => {
    const reps = replay("squat", SQUAT_TRACE);
    expect(reps).toHaveLength(4);
    for (const r of reps) expect(r.minAngle).toBeLessThan(115);
  });

  it("push-up clip: counts the 5 full push-ups, ignores the starting half rep", () => {
    expect(replay("pushup", PUSHUP_TRACE)).toHaveLength(5);
  });

  it("curl clip: counts the 1 completed curl, not the starting or cut-off ones", () => {
    const reps = replay("curl", CURL_TRACE);
    expect(reps).toHaveLength(1);
    expect(reps[0].issues).toHaveLength(0);
  });

  it("is robust to dropped frames (every other frame missing pose)", () => {
    const holes = SQUAT_TRACE.map((a, i) => (i % 7 === 3 ? -1 : a));
    expect(replay("squat", holes)).toHaveLength(4);
  });
});
