import type { PoseLandmarker } from "@mediapipe/tasks-vision";

/** Self-hosted assets (see scripts/copy-wasm.mjs and public/models). */
const WASM_BASE = "/mediapipe";
export const MODEL_URL = "/models/pose_landmarker_lite.task";

export type Delegate = "GPU" | "CPU";

export interface LoadedPose {
  landmarker: PoseLandmarker;
  delegate: Delegate;
  loadMs: number;
}

let cached: Promise<LoadedPose> | null = null;
let lastTs = 0;

/** Strictly increasing timestamp (ms) for detectForVideo, shared by every caller. */
export function monoTs(): number {
  lastTs = Math.max(performance.now(), lastTs + 0.01);
  return lastTs;
}

/**
 * Load MediaPipe Pose Landmarker once per page. Tries the WebGL GPU
 * delegate first and falls back to WASM CPU (e.g. no WebGL2 / blocked GPU).
 */
export function loadPose(onStage?: (stage: string) => void): Promise<LoadedPose> {
  if (cached) return cached;
  cached = (async () => {
    const t0 = performance.now();
    onStage?.("Loading vision runtime");
    const { FilesetResolver, PoseLandmarker } = await import("@mediapipe/tasks-vision");
    const fileset = await FilesetResolver.forVisionTasks(WASM_BASE);
    onStage?.("Loading pose model");
    let lastErr: unknown;
    for (const delegate of ["GPU", "CPU"] as const) {
      try {
        const landmarker = await PoseLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: MODEL_URL, delegate },
          runningMode: "VIDEO",
          numPoses: 1,
          minPoseDetectionConfidence: 0.5,
          minPosePresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });
        // Warm-up: the first GPU inference compiles shaders (seconds on
        // some machines). Do it now on a blank frame instead of mid-set.
        onStage?.("Warming up the GPU");
        const warm = document.createElement("canvas");
        warm.width = 256;
        warm.height = 256;
        warm.getContext("2d")!.fillRect(0, 0, 256, 256);
        landmarker.detectForVideo(warm, monoTs());
        return { landmarker, delegate, loadMs: performance.now() - t0 };
      } catch (e) {
        lastErr = e;
        onStage?.("GPU unavailable, falling back to CPU");
      }
    }
    throw lastErr;
  })();
  cached.catch(() => {
    cached = null;
  });
  return cached;
}
