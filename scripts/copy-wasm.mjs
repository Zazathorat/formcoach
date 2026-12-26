// Copies the MediaPipe vision wasm runtime out of node_modules into public/
// so it is served from the same origin (no CDN at runtime). Runs on
// predev / prebuild; the copied files are git-ignored.
import { copyFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const src = join("node_modules", "@mediapipe", "tasks-vision", "wasm");
const dst = join("public", "mediapipe");
mkdirSync(dst, { recursive: true });
for (const f of ["vision_wasm_internal.js", "vision_wasm_internal.wasm"]) {
  if (!existsSync(join(src, f))) throw new Error(`missing ${f}; run npm install`);
  copyFileSync(join(src, f), join(dst, f));
}
console.log("copied MediaPipe wasm to public/mediapipe");
