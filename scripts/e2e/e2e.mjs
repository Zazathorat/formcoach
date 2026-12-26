// End-to-end check, benchmark and README screenshots for FormCoach.
// Drives headless Chrome through the landing page, all three demo clips
// (live run + window.__formcoachBench + window.__formcoachReplay), the webcam
// path (Chrome fake camera) and mobile layouts. Writes PNGs + results.json.
//
// usage: npm run build && npm start   (in another terminal)
//        CHROME_PATH=/path/to/chrome node scripts/e2e/e2e.mjs http://localhost:3000 docs
import puppeteer from "puppeteer-core";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const base = process.argv[2] ?? "http://localhost:3107";
const out = process.argv[3] ?? "shots";
mkdirSync(out, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: "new",
  args: [
    "--use-fake-ui-for-media-stream",
    "--use-fake-device-for-media-stream",
    "--autoplay-policy=no-user-gesture-required",
    "--ignore-gpu-blocklist",
    "--enable-gpu",
    "--use-angle=d3d11",
    "--window-size=1440,900",
  ],
  defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1.5 },
});
const results = { errors: [] };

async function newPage() {
  const page = await browser.newPage();
  page.on("pageerror", (e) => results.errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && results.errors.push("console: " + m.text()));
  return page;
}

async function clickText(page, selector, text) {
  await page.waitForFunction(
    (s, t) => [...document.querySelectorAll(s)].some((b) => b.textContent.includes(t)),
    { timeout: 20000 },
    selector,
    text,
  );
  await page.evaluate(
    (s, t) => [...document.querySelectorAll(s)].find((b) => b.textContent.includes(t)).click(),
    selector,
    text,
  );
}

// Landing
{
  const page = await newPage();
  await page.goto(base + "/", { waitUntil: "networkidle0" });
  await sleep(2500);
  await page.screenshot({ path: join(out, "landing.png") });
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.reload({ waitUntil: "networkidle0" });
  await sleep(2500);
  await page.screenshot({ path: join(out, "landing-mobile.png") });
  results.landingOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  await page.close();
}

const exercises = [
  { name: "Squat", key: "squat", shotAt: 3.6 },
  { name: "Push-up", key: "pushup", shotAt: 4.3 },
  { name: "Bicep Curl", key: "curl", shotAt: 4.2 },
];

for (const ex of exercises) {
  const page = await newPage();
  await page.goto(base + "/coach", { waitUntil: "networkidle0" });
  await sleep(1200);
  if (ex.key === "squat") await page.screenshot({ path: join(out, "setup.png") });
  await clickText(page, "[role=radio]", ex.name);
  await sleep(300);
  await clickText(page, "button", "Run demo");
  await page.waitForFunction(() => typeof window.__formcoachBench === "function", { timeout: 60000 });
  const t0 = Date.now();
  // Live run: let the clip play through once (~10 s) with real playback.
  const duration = await page.evaluate(() => document.querySelector("video").duration);
  await sleep(duration * 1000 + 1500);
  const live = await page.evaluate(() => ({
    perf: window.__formcoachPerf,
    reps: Number(document.querySelector(".text-\\[92px\\]")?.textContent ?? -1),
  }));
  // Mid-rep screenshot.
  await page.evaluate(async (t) => {
    const v = document.querySelector("video");
    v.currentTime = t;
    await new Promise((r) => v.addEventListener("seeked", r, { once: true }));
  }, ex.shotAt);
  await page.evaluate(() => document.querySelectorAll("[data-sonner-toast] [data-close-button]").forEach((b) => b.click()));
  await sleep(1500);
  const bottom = await page.evaluate(() => document.querySelector("main .grid").getBoundingClientRect().bottom);
  await page.screenshot({ path: join(out, `live-${ex.key}.png`), clip: { x: 0, y: 0, width: 1440, height: Math.ceil(bottom + 28) } });
  const bench = await page.evaluate(() => window.__formcoachBench(200));
  const replay = await page.evaluate(() => window.__formcoachReplay(24));
  delete replay.series;
  replay.values = replay.values.map((o) => Object.entries(o).map(([k, v]) => `${k}=${v}`).join(" "));
  await clickText(page, "button", "End session");
  await sleep(6000); // let the count-ups settle and confetti clear
  await page.screenshot({ path: join(out, `summary-${ex.key}.png`), fullPage: true });
  results[ex.key] = { live, bench, replay, wallMs: Date.now() - t0 };
  await page.close();
}

// Mobile: live view + summary on a phone-sized viewport (fresh page; changing
// isMobile on an existing page reloads it).
{
  const page = await newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.goto(base + "/coach", { waitUntil: "networkidle0" });
  await sleep(1200);
  await page.screenshot({ path: join(out, "setup-mobile.png") });
  await clickText(page, "[role=radio]", "Push-up");
  await sleep(300);
  await clickText(page, "button", "Run demo");
  await page.waitForFunction(() => typeof window.__formcoachBench === "function", { timeout: 60000 });
  await sleep(9000);
  await page.evaluate(() => document.querySelectorAll("[data-sonner-toast] [data-close-button]").forEach((b) => b.click()));
  await sleep(1200);
  await page.screenshot({ path: join(out, "live-mobile.png"), fullPage: true });
  results.liveOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  await clickText(page, "button", "End session");
  await sleep(6000);
  await page.screenshot({ path: join(out, "summary-mobile.png"), fullPage: true });
  // Strict: any element wider than the viewport counts as overflow.
  results.summaryOverflow = await page.evaluate(() =>
    [...document.querySelectorAll("main .glass, main svg")].some((e) => e.getBoundingClientRect().right > window.innerWidth + 1),
  );
  await page.close();
}

// Webcam path with Chrome's fake camera (test pattern, no person).
{
  const page = await newPage();
  await page.goto(base + "/coach", { waitUntil: "networkidle0" });
  await sleep(800);
  await clickText(page, "button", "Start training");
  await page.waitForFunction(() => typeof window.__formcoachPerf === "object" || document.body.innerText.includes("Camera"), { timeout: 60000 });
  await sleep(3000);
  results.camera = await page.evaluate(() => ({
    hasStream: !!document.querySelector("video")?.srcObject,
    hint: document.body.innerText.match(/Step back[^\n]*/)?.[0] ?? null,
    perf: window.__formcoachPerf ?? null,
  }));
  await page.screenshot({ path: join(out, "camera-fake.png") });
  await page.close();
}

await browser.close();
writeFileSync(join(out, "results.json"), JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
