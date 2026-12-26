import { describe, expect, it } from "vitest";
import { EXERCISES, pickSide } from "../exercises";
import { LM, Point } from "../geometry";

/** Build a 33-landmark skeleton with everything invisible, then place points. */
function skeleton(points: Partial<Record<keyof typeof LM, [number, number]>>, vis = 0.95): Point[] {
  const lms: Point[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.05 }));
  for (const [k, [x, y]] of Object.entries(points)) lms[LM[k as keyof typeof LM]] = { x, y, visibility: vis };
  return lms;
}

/** Side-view squatter (left side to camera) with the given knee angle. */
function sideSquat(kneeDeg: number): Point[] {
  const knee: [number, number] = [0.5, 0.7];
  const ankle: [number, number] = [0.5, 0.9];
  const r = (kneeDeg * Math.PI) / 180;
  // Shin points straight down; the thigh sits `kneeDeg` away from it.
  const hip: [number, number] = [knee[0] + 0.2 * Math.sin(r), knee[1] + 0.2 * Math.cos(r)];
  return skeleton({ leftHip: hip, leftKnee: knee, leftAnkle: ankle, leftShoulder: [hip[0], hip[1] - 0.25] });
}

describe("exercise measurement on synthetic skeletons", () => {
  it("squat: measures the knee angle from hip-knee-ankle", () => {
    for (const deg of [170, 120, 90, 70]) {
      const m = EXERCISES.squat.measure(sideSquat(deg), 1);
      expect(m).not.toBeNull();
      expect(m!.primary).toBeCloseTo(deg, 3);
      expect(m!.side).toBe("left");
      expect(m!.values.torsoLean).toBeCloseTo(0, 3);
    }
  });

  it("returns null when the key joints are not visible", () => {
    expect(EXERCISES.squat.measure(sideSquat(120).map((p) => ({ ...p, visibility: 0.1 })), 1)).toBeNull();
  });

  it("picks the more visible body side", () => {
    const lms = skeleton({ rightHip: [0.5, 0.5], rightKnee: [0.5, 0.7], rightAnkle: [0.5, 0.9] });
    expect(pickSide(lms, ["hip", "kn", "an"]).side).toBe("right");
  });

  it("push-up: straight plank has a ~180° body line", () => {
    const lms = skeleton({
      leftShoulder: [0.3, 0.5], leftElbow: [0.3, 0.6], leftWrist: [0.3, 0.7],
      leftHip: [0.55, 0.52], leftAnkle: [0.8, 0.54],
    });
    const m = EXERCISES.pushup.measure(lms, 1)!;
    expect(m.primary).toBeCloseTo(180, 0);
    expect(m.values.bodyLine).toBeGreaterThan(170);
    expect(m.values.bodyTilt).toBeGreaterThan(80);
  });

  it("curl: elbow at 90° with the upper arm pinned", () => {
    const lms = skeleton({
      leftShoulder: [0.5, 0.3], leftElbow: [0.5, 0.5], leftWrist: [0.65, 0.5], leftHip: [0.5, 0.65],
    });
    const m = EXERCISES.curl.measure(lms, 1)!;
    expect(m.primary).toBeCloseTo(90, 3);
    expect(m.values.upperArm).toBeCloseTo(0, 3);
  });
});
