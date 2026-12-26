/** A 2D/3D point in MediaPipe normalized image coordinates (0..1). */
export interface Point {
  x: number;
  y: number;
  z?: number;
  visibility?: number;
}

/** MediaPipe Pose landmark indices we care about. */
export const LM = {
  nose: 0,
  leftShoulder: 11,
  rightShoulder: 12,
  leftElbow: 13,
  rightElbow: 14,
  leftWrist: 15,
  rightWrist: 16,
  leftHip: 23,
  rightHip: 24,
  leftKnee: 25,
  rightKnee: 26,
  leftAnkle: 27,
  rightAnkle: 28,
} as const;

const RAD_TO_DEG = 180 / Math.PI;

/**
 * Interior angle ABC in degrees (0..180), measured at vertex B.
 * `aspect` = frame width / height. Normalized coords squash x on
 * non-square frames, so x is scaled back to pixel proportions first.
 */
export function jointAngle(a: Point, b: Point, c: Point, aspect = 1): number {
  const v1x = (a.x - b.x) * aspect;
  const v1y = a.y - b.y;
  const v2x = (c.x - b.x) * aspect;
  const v2y = c.y - b.y;
  const n1 = Math.hypot(v1x, v1y);
  const n2 = Math.hypot(v2x, v2y);
  if (n1 === 0 || n2 === 0) return NaN;
  const cos = (v1x * v2x + v1y * v2y) / (n1 * n2);
  return Math.acos(Math.min(1, Math.max(-1, cos))) * RAD_TO_DEG;
}

/**
 * 3D interior angle ABC in degrees, for MediaPipe world landmarks (metres,
 * hip-centred). Unlike the 2D angle it doesn't shrink or grow with camera
 * viewpoint, so a squat filmed head-on reads the same as one filmed side-on.
 */
export function jointAngle3D(a: Point, b: Point, c: Point): number {
  const v1 = [a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0)];
  const v2 = [c.x - b.x, c.y - b.y, (c.z ?? 0) - (b.z ?? 0)];
  const n1 = Math.hypot(v1[0], v1[1], v1[2]);
  const n2 = Math.hypot(v2[0], v2[1], v2[2]);
  if (n1 === 0 || n2 === 0) return NaN;
  const cos = (v1[0] * v2[0] + v1[1] * v2[1] + v1[2] * v2[2]) / (n1 * n2);
  return Math.acos(Math.min(1, Math.max(-1, cos))) * RAD_TO_DEG;
}

/**
 * Angle in degrees (0..180) between segment a→b and the vertical axis.
 * 0 = perfectly upright, 90 = horizontal.
 */
export function angleFromVertical(a: Point, b: Point, aspect = 1): number {
  const dx = (b.x - a.x) * aspect;
  const dy = b.y - a.y;
  const n = Math.hypot(dx, dy);
  if (n === 0) return NaN;
  return Math.acos(Math.min(1, Math.max(-1, Math.abs(dy) / n))) * RAD_TO_DEG;
}

/** 3D angle between segment a→b and the vertical (y) axis, for world landmarks. */
export function angleFromVertical3D(a: Point, b: Point): number {
  const dx = b.x - a.x, dy = b.y - a.y, dz = (b.z ?? 0) - (a.z ?? 0);
  const n = Math.hypot(dx, dy, dz);
  if (n === 0) return NaN;
  return Math.acos(Math.min(1, Math.abs(dy) / n)) * RAD_TO_DEG;
}

/** Euclidean distance in aspect-corrected units. */
export function distance(a: Point, b: Point, aspect = 1): number {
  return Math.hypot((a.x - b.x) * aspect, a.y - b.y);
}

/** Exponential moving average used to de-jitter per-frame angles. */
export class Ema {
  private value: number | null = null;
  constructor(private readonly alpha = 0.35) {}
  next(x: number): number {
    if (!Number.isFinite(x)) return this.value ?? x;
    this.value = this.value === null ? x : this.alpha * x + (1 - this.alpha) * this.value;
    return this.value;
  }
  reset() {
    this.value = null;
  }
}

/** Average visibility of a set of landmarks (missing visibility counts as 1). */
export function visibilityOf(lms: Point[], idx: number[]): number {
  let s = 0;
  for (const i of idx) s += lms[i]?.visibility ?? (lms[i] ? 1 : 0);
  return s / idx.length;
}
