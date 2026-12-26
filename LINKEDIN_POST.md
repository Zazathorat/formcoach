# LinkedIn post (ready to paste)

I built an AI personal trainer that runs entirely in your browser. 🏋️

FormCoach watches you through your webcam, counts your squats, push-ups and bicep curls, and tells you out loud how to fix your form ("go deeper", "knees out", "keep your back straight"). No server, no uploads, no API keys: the video never leaves your device.

How it works:
→ MediaPipe Pose Landmarker tracks 33 body landmarks on the GPU via WebGL
→ Joint angles are computed from 3D world landmarks, so a squat filmed head-on is measured correctly (in 2D the knee angle never dropped below 128°, so no reps were counted)
→ A joint-angle state machine with hysteresis counts reps without double-counting jitter
→ Form checks adapt to each person's own stance instead of using one-size-fits-all thresholds
→ The Web Speech API gives spoken cues, and the session ends with a form score and an angle-over-time chart

Numbers I measured:
⚡ ~11 ms per frame for the full pipeline on a laptop GPU (about 90 fps of headroom)
🎯 10/10 reps counted correctly on the demo clips, with a pose found in 100% of 978 frames
🧪 47 unit tests, including real pose traces recorded from the demo clips

The most useful lesson: my first version counted zero squats on a front-facing video. Replaying the clip frame by frame and plotting the angles showed exactly why, and that drove the switch to 3D angles and person-relative form checks.

Built with Next.js, TypeScript, Tailwind, MediaPipe and Motion. Deployed free on Vercel.

🔗 Try it (there's a demo mode if you don't have a camera): https://formcoach-nine.vercel.app
💻 Code: https://github.com/Zazathorat/formcoach

I'm looking for software engineering internships, especially in AI/ML, computer vision or frontend. I'd love to connect!

#ComputerVision #MachineLearning #WebDevelopment #NextJS #TypeScript #MediaPipe #AI #Internship #BuildInPublic

---

# Resume bullets

- **Built** FormCoach, a real-time AI workout coach in **Next.js, TypeScript and MediaPipe Pose** that runs fully in the browser on WebGL, processing every webcam frame in **~11 ms median (≈90 fps headroom)** with zero backend or API cost.
- **Engineered** joint-angle rep-counting state machines with hysteresis on **3D pose landmarks**, reaching **10/10 correct reps and 100% pose detection across 978 frames** of test video. This fixed a front-view failure where 2D angles counted 0 reps.
- **Shipped** live spoken form feedback (Web Speech API), per-rep scoring and interactive SVG analytics, backed by **47 Vitest unit tests** and a headless-Chrome E2E benchmark suite. Deployed on **Vercel** with a responsive, accessible UI that respects reduced motion.
