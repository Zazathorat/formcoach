// Records the live demo into an animated GIF for the README.
// usage: node gif.mjs <baseUrl> <exerciseName> <out.gif> [seconds]
import puppeteer from "puppeteer-core";
import gifenc from "gifenc";
import pngjs from "pngjs";
const { GIFEncoder, quantize, applyPalette } = gifenc;
const { PNG } = pngjs;
import { writeFileSync } from "node:fs";

const [base = "http://localhost:3107", name = "Squat", out = "demo.gif", secs = "9"] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: "new",
  args: ["--autoplay-policy=no-user-gesture-required", "--ignore-gpu-blocklist", "--enable-gpu", "--use-angle=d3d11"],
  defaultViewport: { width: 1240, height: 760, deviceScaleFactor: 0.7 },
});
const page = await browser.newPage();
await page.goto(base + "/coach", { waitUntil: "networkidle0" });
await sleep(800);
await page.evaluate((n) => [...document.querySelectorAll("[role=radio]")].find((b) => b.textContent.includes(n)).click(), name);
await sleep(300);
await page.evaluate(() => [...document.querySelectorAll("button")].find((b) => b.textContent.includes("Run demo")).click());
await page.waitForFunction(() => typeof window.__formcoachBench === "function", { timeout: 60000 });
await sleep(1200);
await page.evaluate(() => document.querySelectorAll("[data-sonner-toast] [data-close-button]").forEach((b) => b.click()));
// Let fps / count-up readouts reach steady state before recording.
await sleep(3500);
await page.evaluate(() => document.querySelectorAll("[data-sonner-toast] [data-close-button]").forEach((b) => b.click()));
await sleep(500);
const rect = await page.evaluate(() => {
  const r = document.querySelector("main .grid").getBoundingClientRect();
  return { x: Math.floor(r.x) - 8, y: Math.floor(r.y) - 8, width: Math.ceil(r.width) + 16, height: Math.ceil(r.height) + 16 };
});
// CDP screencast streams compositor frames without stalling rendering the
// way back-to-back screenshots do. Keep at most ~10 fps for GIF size.
const frames = [];
const cdp = await page.createCDPSession();
let lastTs = 0;
cdp.on("Page.screencastFrame", async (f) => {
  cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
  const ts = f.metadata.timestamp * 1000;
  if (ts - lastTs < 95) return;
  frames.push({ buf: Buffer.from(f.data, "base64"), ts, scale: f.metadata.deviceWidth });
  lastTs = ts;
});
await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
await sleep(Number(secs) * 1000);
await cdp.send("Page.stopScreencast");
await browser.close();
const dpr = 0.7;
const crop = (png) => {
  const s = png.width / 1240; // screencast pixel ratio
  const cx = Math.round(rect.x * s), cy = Math.round(rect.y * s);
  const cw = Math.round(rect.width * s), ch = Math.round(rect.height * s);
  const outPng = new PNG({ width: cw, height: ch });
  for (let y = 0; y < ch; y++) {
    png.data.copy(outPng.data, y * cw * 4, ((cy + y) * png.width + cx) * 4, ((cy + y) * png.width + cx + cw) * 4);
  }
  return outPng;
};
void dpr;
/** Area-average downscale to `tw` pixels wide. */
const shrink = (png, tw = 820) => {
  const k = png.width / tw;
  const th = Math.round(png.height / k);
  const o = new PNG({ width: tw, height: th });
  for (let y = 0; y < th; y++) {
    const y0 = Math.floor(y * k), y1 = Math.max(y0 + 1, Math.floor((y + 1) * k));
    for (let x = 0; x < tw; x++) {
      const x0 = Math.floor(x * k), x1 = Math.max(x0 + 1, Math.floor((x + 1) * k));
      let r = 0, g = 0, b = 0, n = 0;
      for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) {
        const i = (yy * png.width + xx) * 4;
        r += png.data[i]; g += png.data[i + 1]; b += png.data[i + 2]; n++;
      }
      const j = (y * tw + x) * 4;
      o.data[j] = r / n; o.data[j + 1] = g / n; o.data[j + 2] = b / n; o.data[j + 3] = 255;
    }
  }
  return o;
};
const enc = GIFEncoder();
for (let i = 0; i < frames.length; i++) {
  const png = shrink(crop(PNG.sync.read(frames[i].buf)));
  frames[i].png = png;
  const delay = Math.round(frames[i + 1] ? frames[i + 1].ts - frames[i].ts : 100);
  const palette = quantize(png.data, 192);
  const index = applyPalette(png.data, palette);
  enc.writeFrame(index, png.width, png.height, { palette, delay, repeat: 0 });
}
enc.finish();
writeFileSync(out, enc.bytes());
console.log(`${frames.length} frames, ${frames[0].png.width}x${frames[0].png.height}, ${(enc.bytes().length / 1e6).toFixed(1)} MB`);
