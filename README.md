<div align="center">

# 🏋️ FormCoach

**A real-time AI workout form coach that runs entirely in your browser.**
It counts squats, push-ups and bicep curls from your webcam, scores every rep, and tells you what to fix out loud, all on-device.

### [▶ Live demo: https://formcoach-nine.vercel.app](https://formcoach-nine.vercel.app)

_No camera? Hit **Run demo** to watch it coach a bundled sample clip._

![Next.js](https://img.shields.io/badge/Next.js_16-000?logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React_19-20232a?logo=react&logoColor=61DAFB)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_v4-0F172A?logo=tailwindcss&logoColor=38BDF8)
![MediaPipe](https://img.shields.io/badge/MediaPipe_Pose-0097A7?logo=google&logoColor=white)
![WebGL](https://img.shields.io/badge/WebGL_GPU-990000?logo=webgl&logoColor=white)
![Motion](https://img.shields.io/badge/Motion-FF0055?logo=framer&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-47_tests-6E9F18?logo=vitest&logoColor=white)
![Vercel](https://img.shields.io/badge/Deployed_on-Vercel-000?logo=vercel&logoColor=white)

![FormCoach tracking squats in real time](docs/demo.gif)

</div>

---

## ✨ Features

- **Live skeleton overlay**: 33 body landmarks from MediaPipe Pose Landmarker, drawn as a glowing skeleton coloured by form quality (lime = good, amber = one fault, red = several). The working joint gets an angle arc and a live readout.
- **Automatic rep counting** for **squats, push-ups and bicep curls**, using joint-angle state machines with hysteresis, so jitter never double-counts.
- **Live form feedback**, on screen and **spoken via the Web Speech API**: _"Go deeper"_, _"Go lower"_, _"Knees out"_, _"Chest up"_, _"Keep your back straight"_, _"Elbows in"_, _"Don't swing"_.
- **Per-rep scoring**: every rep starts at 100, missing target depth costs 25 and each form fault costs 20. An animated form-score ring updates as you go.
- **Session summary**: rep count, form score, best rep, tempo, deepest angle, an interactive **joint-angle-over-time chart** (crosshair tooltip, threshold lines, rep markers), per-rep score columns with a table view, and a "what to work on" breakdown.
- **Demo mode**: three bundled sample clips (Pexels, free licence) for visitors without a webcam. They run the exact same model and logic.
- **FPS and latency HUD**: frames per second, inference ms, total frame ms and GPU/CPU delegate, always on screen.
- **Private by design**: video never leaves the device. There's no backend, no API keys and no uploads. It's a static site on Vercel.
- **Polished UI**: dark glassmorphism, aurora background, spring animations everywhere (Motion), toasts, confetti on milestones, skeleton loading states, responsive down to 360 px, and it respects `prefers-reduced-motion`.

## 📸 Screenshots

| Landing | Pick an exercise |
|---|---|
| ![Landing page](docs/landing.png) | ![Exercise picker](docs/setup.png) |

| Live: squat (front view) | Live: bicep curl |
|---|---|
| ![Live squat tracking](docs/live-squat.png) | ![Live curl tracking](docs/live-curl.png) |

| Session summary | Mobile: live | Mobile: summary |
|---|---|---|
| ![Session summary](docs/summary-squat.png) | ![Mobile live view](docs/live-mobile.png) | ![Mobile summary](docs/summary-mobile.png) |

## 📊 Performance (measured)

All numbers come from [`scripts/e2e/e2e.mjs`](scripts/e2e/e2e.mjs): headless Chrome driving the production build. The raw output is in [`docs/benchmark-results.json`](docs/benchmark-results.json).
Hardware: laptop with an **NVIDIA RTX 4050 Laptop GPU** (WebGL via ANGLE/D3D11). Model: `pose_landmarker_lite` (float16).

| Metric | Result |
|---|---|
| Pose inference, median / p95 (200 runs per clip) | **10.2–11.0 ms / 13.8–14.3 ms** |
| Full per-frame pipeline (inference + 3D angles + state machine + canvas draw), median | **10.3–11.1 ms → 90–97 fps headroom** |
| Live demo playback, frames processed per second | **23.3–24.3 fps**, i.e. every frame of the 24/25 fps clips |
| Live inference during playback, median / p95 | 12.6–13.5 ms / 15.5–18.5 ms |
| Rep-count accuracy on the bundled clips | **10 / 10 reps** (4 squats, 5 push-ups, 1 curl), live **and** frame-by-frame replay |
| Pose detected | **100%** of 978 frames across the 3 clips |
| Model load (wasm + model, warm HTTP cache) | ~0.8 s · cold first load ~7–10 s, including a one-off GPU shader warm-up |
| Unit tests | **47 passing** (Vitest, ~0.4 s) |

In the Claude desktop app's built-in Chromium browser on the same laptop, inference measured **7.4 ms median / 8.5 ms p95**.

## 🧠 How it works

```mermaid
flowchart LR
    A[📷 Webcam / demo clip<br/>&lt;video&gt;] -->|requestVideoFrameCallback<br/>once per decoded frame| B[MediaPipe Pose Landmarker<br/>WASM + WebGL GPU]
    B -->|33 image landmarks<br/>+ 33 3D world landmarks| C[Exercise metrics<br/>3D joint angles, torso lean,<br/>knee/ankle ratio]
    C --> D[EMA smoothing]
    D --> E{Rep state machine<br/>rest ⇄ active<br/>with hysteresis}
    C --> F[Form checks<br/>debounced 4 frames,<br/>relative to user's own baseline]
    E -->|rep event| G[Per-rep score]
    F -->|fault cues| G
    G --> H[🎨 Canvas skeleton<br/>colored by quality]
    G --> I[🔊 Web Speech API<br/>throttled coach]
    G --> J[📈 HUD + session summary<br/>React + Motion + SVG charts]
```

1. **Detect.** Each new video frame goes to MediaPipe Pose Landmarker (`lite` model, GPU delegate with automatic CPU fallback). `requestVideoFrameCallback` guarantees each decoded frame is processed exactly once. The wasm runtime and model are self-hosted, so there are no third-party calls at runtime.
2. **Measure in 3D.** Joint angles (knee for squats, elbow for push-ups and curls) are computed from MediaPipe's **3D world landmarks**, not 2D pixels. A squat filmed head-on foreshortens badly in 2D: on the demo clip the 2D knee angle never dropped below 128°, so no reps counted. The 3D angle correctly reaches about 85°.
3. **Count.** A two-state machine (`rest` ⇄ `active`) with hysteresis between a lockout threshold and a bottom threshold, on an EMA-smoothed angle. A rep counts only on a full lockout → bottom → lockout cycle. Half reps emit a "go deeper" cue instead. The counter only arms once you've been seen in the start position.
4. **Coach.** Form rules run every frame and must hold for 4 consecutive frames before they fire. They are **relative to your own lockout posture**, learned live: a wide-stance squat naturally has knees about 0.6× the ankle gap, and a seated curler leans about 20°. Absolute thresholds flagged both as faults, so the relative rules were added after replaying the real clips.
5. **Speak.** The Web Speech API says the rep count plus the top fault, throttled so the same cue never repeats within 5 s.

### Thresholds (3D world-landmark angles)

| Exercise | Joint | Lockout above | Bottom below | Target depth | Form checks |
|---|---|---|---|---|---|
| Squat | hip–knee–ankle | 148° | 115° | ≤ 100° | knees caving (frontal view, vs. standing ratio), chest up (torso lean > 50°) |
| Push-up | shoulder–elbow–wrist | 150° | 115° | ≤ 100° | straight plank line (shoulder–hip–ankle ≥ 155°) |
| Bicep curl | shoulder–elbow–wrist | 145° | 95° | ≤ 78° | elbows pinned (+25° drift), no swing (+15° lean) |

The thresholds were calibrated by replaying the demo clips frame by frame (`window.__formcoachReplay()`). The recorded angle traces are checked into [`src/lib/__tests__/fixtures.ts`](src/lib/__tests__/fixtures.ts) as regression tests.

## 🧪 Testing

```bash
npm test          # 47 unit tests: geometry, state machine, scoring, speech throttling, real recorded traces
npm run lint
npm run build && npm start
npm run e2e       # headless Chrome E2E + benchmark (set CHROME_PATH if Chrome isn't in the default location)
```

The unit tests cover:
- 2D and 3D joint angles, including aspect-ratio correction and the head-on foreshortening case
- the rep state machine: full reps, half reps, jitter, hysteresis, dropped frames and lost tracking
- form checks, including the "user's own stance is not a fault" cases
- scoring and speech throttling
- **real pose traces** recorded from the three demo clips, which must produce exactly 4 / 5 / 1 reps

## 🗂️ Project structure

```
src/
  app/                  Next.js App Router pages (landing, /coach)
  components/
    coach/Coach.tsx     setup → live session → summary flow; inference loop
    coach/hud.tsx       rep counter, score ring, ROM bar, cue stack, perf chip
    coach/charts.tsx    angle-over-time chart + per-rep score columns (SVG)
    coach/Summary.tsx   session summary
    ui/                 shadcn-style Button / Card primitives (cva + Radix Slot)
  lib/
    geometry.ts         2D/3D joint angles, EMA, visibility
    exercises.ts        per-exercise metrics, thresholds, form checks
    repCounter.ts       rep state machine + scoring
    speech.ts           throttled Web Speech coach
    pose.ts             MediaPipe loader (GPU → CPU fallback, warm-up)
    draw.ts             canvas skeleton renderer
scripts/
  copy-wasm.mjs         copies the MediaPipe wasm into public/ at build time
  e2e/                  headless Chrome E2E, benchmark, screenshot + GIF capture
public/demo/            sample clips (Pexels)
public/models/          pose_landmarker_lite.task
```

## 🚀 Run locally

```bash
git clone https://github.com/Zazathorat/formcoach.git
cd formcoach
npm install
npm run dev     # http://localhost:3000
```

Webcam access needs `localhost` or HTTPS. Everything else is static, so the app deploys to any static host. It's on Vercel's free tier with zero configuration.

## 🙏 Credits

- Pose estimation: [MediaPipe Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker) (Apache 2.0)
- Demo clips (Pexels licence): ["A Woman Doing Squats"](https://www.pexels.com/video/a-woman-doing-squats-6454275/) and ["A Man Doing Bicep Curls"](https://www.pexels.com/video/a-man-doing-bicep-curls-6455077/) by Julia Larson, and ["Man Doing Push-ups"](https://www.pexels.com/video/man-doing-push-ups-4964650/) by olia danilevich

_FormCoach is a portfolio project, not medical or professional training advice._
