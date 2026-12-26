import {
  LM, Point, angleFromVertical, angleFromVertical3D, distance, jointAngle, jointAngle3D, visibilityOf,
} from "./geometry";

export type ExerciseId = "squat" | "pushup" | "curl";
export type Side = "left" | "right";

export type CueId =
  | "go_deeper"
  | "go_lower"
  | "curl_higher"
  | "knees_caving"
  | "chest_up"
  | "back_straight"
  | "elbows_pinned"
  | "no_swing"
  | "good_rep";

export interface Cue {
  id: CueId;
  text: string;
  /** What the speech synthesizer says. */
  speech: string;
  tone: "warn" | "good";
}

export const CUES: Record<CueId, Cue> = {
  go_deeper: { id: "go_deeper", text: "Go deeper", speech: "Go deeper", tone: "warn" },
  go_lower: { id: "go_lower", text: "Go lower", speech: "Go lower", tone: "warn" },
  curl_higher: { id: "curl_higher", text: "Curl all the way up", speech: "Curl all the way up", tone: "warn" },
  knees_caving: { id: "knees_caving", text: "Knees caving in, push them out", speech: "Knees out", tone: "warn" },
  chest_up: { id: "chest_up", text: "Keep your chest up", speech: "Chest up", tone: "warn" },
  back_straight: { id: "back_straight", text: "Keep your back straight", speech: "Keep your back straight", tone: "warn" },
  elbows_pinned: { id: "elbows_pinned", text: "Keep elbows pinned to your sides", speech: "Elbows in", tone: "warn" },
  no_swing: { id: "no_swing", text: "Don't swing your torso", speech: "Don't swing", tone: "warn" },
  good_rep: { id: "good_rep", text: "Great rep!", speech: "Good", tone: "good" },
};

export interface Metrics {
  /** Primary joint angle that drives the rep state machine (degrees). */
  primary: number;
  side: Side;
  /** Mean visibility of the landmarks used (0..1). */
  visibility: number;
  /** Secondary measurements used by form checks. */
  values: Record<string, number>;
}

export type Phase = "rest" | "active";

export interface FormCheck {
  cue: CueId;
  /**
   * Return true when the fault is present on this frame. `baseline` holds the
   * user's own values (smoothed) from the lockout position, so checks can be
   * relative to their stance rather than one-size-fits-all.
   */
  test: (m: Metrics, phase: Phase, inRep: boolean, baseline: Record<string, number>) => boolean;
}

export interface ExerciseConfig {
  id: ExerciseId;
  name: string;
  joint: string;
  tagline: string;
  /** Primary angle above this = rest / lockout position. */
  restAbove: number;
  /** Primary angle below this = bottom of the rep reached. */
  activeBelow: number;
  /** Full range of motion means reaching at least this angle. */
  targetDepth: number;
  /** Cue to give when depth is not reached. */
  depthCue: CueId;
  /**
   * `lms` = normalized image landmarks (visibility, 2D checks).
   * `world` = optional 3D world landmarks; when given, joint angles are
   * computed in 3D so they are independent of camera viewpoint.
   */
  measure: (lms: Point[], aspect: number, world?: Point[]) => Metrics | null;
  checks: FormCheck[];
  /** Landmarks to highlight on the skeleton for this exercise. */
  focus: (side: Side) => number[];
}

const S = (side: Side) =>
  side === "left"
    ? { sh: LM.leftShoulder, el: LM.leftElbow, wr: LM.leftWrist, hip: LM.leftHip, kn: LM.leftKnee, an: LM.leftAnkle }
    : { sh: LM.rightShoulder, el: LM.rightElbow, wr: LM.rightWrist, hip: LM.rightHip, kn: LM.rightKnee, an: LM.rightAnkle };

/** Pick the body side the camera sees best for the given joints. */
export function pickSide(lms: Point[], joints: (keyof ReturnType<typeof S>)[]): { side: Side; vis: number } {
  const l = S("left");
  const r = S("right");
  const lv = visibilityOf(lms, joints.map((j) => l[j]));
  const rv = visibilityOf(lms, joints.map((j) => r[j]));
  return lv >= rv ? { side: "left", vis: lv } : { side: "right", vis: rv };
}

const MIN_VIS = 0.5;

/** Angle helpers that prefer 3D world landmarks and fall back to 2D. */
function angles(lms: Point[], aspect: number, world?: Point[]) {
  const w = world && world.length === lms.length ? world : undefined;
  return {
    joint: (a: number, b: number, c: number) =>
      w ? jointAngle3D(w[a], w[b], w[c]) : jointAngle(lms[a], lms[b], lms[c], aspect),
    lean: (a: number, b: number) => (w ? angleFromVertical3D(w[a], w[b]) : angleFromVertical(lms[a], lms[b], aspect)),
  };
}

export const EXERCISES: Record<ExerciseId, ExerciseConfig> = {
  squat: {
    id: "squat",
    name: "Squat",
    joint: "Knee",
    tagline: "Hip-knee-ankle angle",
    // Thresholds calibrated on 3D world-landmark angles (which read ~10-15°
    // lower at lockout than idealised 2D side-view angles).
    restAbove: 148,
    activeBelow: 115,
    targetDepth: 100,
    depthCue: "go_deeper",
    measure(lms, aspect, world) {
      const { side, vis } = pickSide(lms, ["hip", "kn", "an"]);
      if (vis < MIN_VIS) return null;
      const j = S(side);
      const A = angles(lms, aspect, world);
      const knee = A.joint(j.hip, j.kn, j.an);
      const torsoLean = A.lean(j.sh, j.hip);
      // Knee valgus is only measurable when facing the camera: compare the
      // knee gap to the ankle gap. Frontal view = hips appear wide.
      const hipW = distance(lms[LM.leftHip], lms[LM.rightHip], aspect);
      const torsoLen = distance(lms[j.sh], lms[j.hip], aspect) || 1;
      const frontal = hipW / torsoLen > 0.35 ? 1 : 0;
      const kneeGap = distance(lms[LM.leftKnee], lms[LM.rightKnee], aspect);
      const ankleGap = distance(lms[LM.leftAnkle], lms[LM.rightAnkle], aspect) || 1;
      return { primary: knee, side, visibility: vis, values: { torsoLean, frontal, kneeRatio: kneeGap / ankleGap } };
    },
    checks: [
      // Valgus = knee gap shrinks vs. the user's own standing knee/ankle ratio
      // while meaningfully bent. (A wide stance naturally reads ~0.6 standing.)
      {
        cue: "knees_caving",
        test: (m, _p, inRep, base) =>
          inRep && m.primary < 130 && m.values.frontal === 1 && base.kneeRatio > 0 && m.values.kneeRatio < base.kneeRatio * 0.8,
      },
      { cue: "chest_up", test: (m, _p, inRep) => inRep && m.values.torsoLean > 50 },
    ],
    focus: (side) => {
      const j = S(side);
      return [j.hip, j.kn, j.an];
    },
  },
  pushup: {
    id: "pushup",
    name: "Push-up",
    joint: "Elbow",
    tagline: "Shoulder-elbow-wrist angle",
    restAbove: 150,
    activeBelow: 115,
    targetDepth: 100,
    depthCue: "go_lower",
    measure(lms, aspect, world) {
      const { side, vis } = pickSide(lms, ["sh", "el", "wr", "hip"]);
      if (vis < MIN_VIS) return null;
      const j = S(side);
      const A = angles(lms, aspect, world);
      const elbow = A.joint(j.sh, j.el, j.wr);
      const bodyLine = A.joint(j.sh, j.hip, j.an);
      const bodyTilt = A.lean(j.sh, j.an);
      return { primary: elbow, side, visibility: vis, values: { bodyLine, bodyTilt } };
    },
    checks: [
      // Only judge the plank line when the body is roughly horizontal.
      { cue: "back_straight", test: (m) => m.values.bodyTilt > 50 && m.values.bodyLine < 155 },
    ],
    focus: (side) => {
      const j = S(side);
      return [j.sh, j.el, j.wr];
    },
  },
  curl: {
    id: "curl",
    name: "Bicep Curl",
    joint: "Elbow",
    tagline: "Shoulder-elbow-wrist angle",
    restAbove: 145,
    activeBelow: 95,
    targetDepth: 78,
    depthCue: "curl_higher",
    measure(lms, aspect, world) {
      const { side, vis } = pickSide(lms, ["sh", "el", "wr"]);
      if (vis < MIN_VIS) return null;
      const j = S(side);
      const A = angles(lms, aspect, world);
      const elbow = A.joint(j.sh, j.el, j.wr);
      const upperArm = A.joint(j.el, j.sh, j.hip);
      const torsoLean = A.lean(j.sh, j.hip);
      return { primary: elbow, side, visibility: vis, values: { upperArm, torsoLean } };
    },
    checks: [
      // Relative to the user's own arms-extended posture: camera angle, seated
      // vs. standing and natural posture all shift the absolute numbers.
      { cue: "elbows_pinned", test: (m, _p, inRep, base) => inRep && m.values.upperArm > (base.upperArm ?? 15) + 25 },
      { cue: "no_swing", test: (m, _p, inRep, base) => inRep && m.values.torsoLean > (base.torsoLean ?? 5) + 15 },
    ],
    focus: (side) => {
      const j = S(side);
      return [j.sh, j.el, j.wr];
    },
  },
};
