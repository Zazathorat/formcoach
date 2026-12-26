# FormCoach: morning to-do

Everything is shipped and verified:
- Repo: https://github.com/Zazathorat/formcoach (pushes to `main` auto-deploy)
- Live: https://formcoach-nine.vercel.app (headless-Chrome E2E against production: 10/10 demo reps, ~24 fps, 0 console errors)

Only you can do these:

1. **Try it with your real webcam (2 minutes).** Open https://formcoach-nine.vercel.app/coach, pick Squat, click **Start training**, allow the camera, stand back so your whole body is in frame, and do 5 squats. Check that:
   - the rep count goes up once per squat
   - you **hear** the voice cues (the rep count, plus "go deeper" etc.). Voice couldn't be heard during automated testing.
   - If anything feels off (counts too early or late, false cues), tell Claude what happened. The thresholds live in `src/lib/exercises.ts`.
2. **Post on LinkedIn.** The text is in `LINKEDIN_POST.md`. Attach `docs/demo.gif` or a screen recording of yourself using it; a real person on camera gets much more engagement than the stock clip.
3. **Optional:** pin the repo on your GitHub profile and add the live URL to the repo's "About" box (the description is already set).

Decisions made without you (safe defaults, easy to change):
- Licence: MIT, with your GitHub handle as the copyright holder.
- Demo clips are free Pexels videos, credited in the README.
- `.npmrc` sets `legacy-peer-deps=true` to work around an eslint 10 peer conflict in Next 16's lint config.
