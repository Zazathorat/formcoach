import { describe, expect, it } from "vitest";
import { Ema, angleFromVertical, angleFromVertical3D, jointAngle, jointAngle3D, visibilityOf } from "../geometry";

describe("jointAngle", () => {
  it("returns 90° for a right angle", () => {
    expect(jointAngle({ x: 0, y: 1 }, { x: 0, y: 0 }, { x: 1, y: 0 })).toBeCloseTo(90, 5);
  });
  it("returns 180° for collinear points", () => {
    expect(jointAngle({ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 })).toBeCloseTo(180, 5);
  });
  it("returns 0° when both rays point the same way", () => {
    expect(jointAngle({ x: 1, y: 0 }, { x: 0, y: 0 }, { x: 2, y: 0 })).toBeCloseTo(0, 5);
  });
  it("returns 45°", () => {
    expect(jointAngle({ x: 1, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 1 })).toBeCloseTo(45, 5);
  });
  it("is symmetric in a and c", () => {
    const a = { x: 0.2, y: 0.7 }, b = { x: 0.4, y: 0.4 }, c = { x: 0.9, y: 0.5 };
    expect(jointAngle(a, b, c)).toBeCloseTo(jointAngle(c, b, a), 10);
  });
  it("corrects for non-square frames via aspect", () => {
    // In a 16:9 frame, normalized (0.5625, 0) → (0, 1) is a true 45° diagonal.
    const deg = jointAngle({ x: 0.5625, y: 0 }, { x: 0, y: 0 }, { x: 0.5625, y: 1 }, 16 / 9);
    expect(deg).toBeCloseTo(45, 5);
  });
  it("returns NaN for degenerate input", () => {
    expect(jointAngle({ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 1 })).toBeNaN();
  });
});

describe("jointAngle3D", () => {
  it("measures a right angle that lies along the depth axis", () => {
    // A 90° knee seen head-on: 2D projection collapses it, 3D does not.
    const hip = { x: 0, y: 0, z: -0.4 }, knee = { x: 0, y: 0.4, z: 0 }, ankle = { x: 0, y: 0.8, z: -0.4 };
    expect(jointAngle3D(hip, knee, ankle)).toBeCloseTo(90, 5);
    expect(jointAngle(hip, knee, ankle)).toBeCloseTo(180, 5);
  });
  it("matches the 2D angle when z is flat", () => {
    const a = { x: 0.2, y: 0.7, z: 0 }, b = { x: 0.4, y: 0.4, z: 0 }, c = { x: 0.9, y: 0.5, z: 0 };
    expect(jointAngle3D(a, b, c)).toBeCloseTo(jointAngle(a, b, c), 8);
  });
  it("angleFromVertical3D sees forward lean in depth", () => {
    expect(angleFromVertical3D({ x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 1 })).toBeCloseTo(45, 5);
  });
});

describe("angleFromVertical", () => {
  it("is 0 for an upright segment and 90 for horizontal", () => {
    expect(angleFromVertical({ x: 0.5, y: 0.2 }, { x: 0.5, y: 0.8 })).toBeCloseTo(0, 5);
    expect(angleFromVertical({ x: 0.2, y: 0.5 }, { x: 0.8, y: 0.5 })).toBeCloseTo(90, 5);
  });
  it("ignores direction", () => {
    expect(angleFromVertical({ x: 0, y: 0 }, { x: 1, y: 1 })).toBeCloseTo(45, 5);
    expect(angleFromVertical({ x: 1, y: 1 }, { x: 0, y: 0 })).toBeCloseTo(45, 5);
  });
});

describe("Ema", () => {
  it("starts at the first value and converges", () => {
    const e = new Ema(0.5);
    expect(e.next(10)).toBe(10);
    expect(e.next(20)).toBe(15);
    expect(e.next(20)).toBe(17.5);
  });
  it("holds the last value on NaN", () => {
    const e = new Ema(0.5);
    e.next(10);
    expect(e.next(NaN)).toBe(10);
  });
});

describe("visibilityOf", () => {
  it("averages visibility and treats missing landmarks as 0", () => {
    const lms = [{ x: 0, y: 0, visibility: 1 }, { x: 0, y: 0, visibility: 0.5 }];
    expect(visibilityOf(lms, [0, 1])).toBeCloseTo(0.75);
    expect(visibilityOf(lms, [0, 5])).toBeCloseTo(0.5);
  });
});
