import type { Point } from "./geometry";

/** Body-only skeleton (MediaPipe indices), face points skipped for a cleaner look. */
export const BODY_CONNECTIONS: [number, number][] = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
  [11, 23], [12, 24], [23, 24],
  [23, 25], [25, 27], [24, 26], [26, 28],
  [27, 29], [29, 31], [27, 31], [28, 30], [30, 32], [28, 32],
  [15, 17], [15, 19], [16, 18], [16, 20],
];
const BODY_POINTS = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28, 31, 32];

export type Quality = "good" | "warn" | "bad" | "idle";

export const QUALITY_COLORS: Record<Quality, string> = {
  good: "#b5ff4d",
  warn: "#fbb315",
  bad: "#ff4d5e",
  idle: "#8b93ff",
};

interface DrawOptions {
  quality: Quality;
  /** [a, vertex, c] of the primary joint, drawn with an angle arc. */
  focus?: number[];
  angle?: number;
  mirrored?: boolean;
}

const VIS = 0.45;

export function drawSkeleton(ctx: CanvasRenderingContext2D, lms: Point[], opts: DrawOptions) {
  const { width: w, height: h } = ctx.canvas;
  ctx.clearRect(0, 0, w, h);
  if (!lms?.length) return;
  const color = QUALITY_COLORS[opts.quality];
  const scale = Math.max(1, Math.min(w, h) / 480);
  const P = (i: number) => ({ x: lms[i].x * w, y: lms[i].y * h, v: lms[i].visibility ?? 1 });

  // Glow pass + crisp pass for the limbs.
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const pass of [0, 1]) {
    ctx.save();
    if (pass === 0) {
      ctx.shadowColor = color;
      ctx.shadowBlur = 18 * scale;
      ctx.strokeStyle = color + "66";
      ctx.lineWidth = 9 * scale;
    } else {
      ctx.strokeStyle = color;
      ctx.lineWidth = 3.5 * scale;
    }
    ctx.beginPath();
    for (const [a, b] of BODY_CONNECTIONS) {
      const pa = P(a), pb = P(b);
      if (pa.v < VIS || pb.v < VIS) continue;
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Joints.
  for (const i of BODY_POINTS) {
    const p = P(i);
    if (p.v < VIS) continue;
    ctx.beginPath();
    ctx.fillStyle = "#0b0d14";
    ctx.arc(p.x, p.y, 5.5 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.fillStyle = color;
    ctx.arc(p.x, p.y, 3.2 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  // Primary joint: highlighted limbs + angle arc + label.
  if (opts.focus && opts.focus.length === 3 && Number.isFinite(opts.angle)) {
    const [a, b, c] = opts.focus.map(P);
    if (a.v >= VIS && b.v >= VIS && c.v >= VIS) {
      ctx.save();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 5 * scale;
      ctx.shadowColor = color;
      ctx.shadowBlur = 24 * scale;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(c.x, c.y);
      ctx.stroke();
      ctx.restore();

      const r = 34 * scale;
      const a1 = Math.atan2(a.y - b.y, a.x - b.x);
      const a2 = Math.atan2(c.y - b.y, c.x - b.x);
      let d = a2 - a1;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.arc(b.x, b.y, r, a1, a1 + d, d < 0);
      ctx.closePath();
      ctx.fillStyle = color + "33";
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2 * scale;
      ctx.stroke();
      ctx.restore();

      // Label (counter-flipped when the canvas is mirrored via CSS).
      const mid = a1 + d / 2;
      const lx = b.x - Math.cos(mid) * (r + 30 * scale);
      const ly = b.y - Math.sin(mid) * (r + 30 * scale);
      const text = `${Math.round(opts.angle!)}°`;
      ctx.save();
      ctx.translate(lx, ly);
      if (opts.mirrored) ctx.scale(-1, 1);
      ctx.font = `600 ${16 * scale}px ui-sans-serif, system-ui, sans-serif`;
      const tw = ctx.measureText(text).width;
      const ph = 26 * scale, pw = tw + 16 * scale;
      ctx.fillStyle = "rgba(7,8,13,0.78)";
      ctx.beginPath();
      ctx.roundRect(-pw / 2, -ph / 2, pw, ph, ph / 2);
      ctx.fill();
      ctx.strokeStyle = color + "aa";
      ctx.lineWidth = 1.5 * scale;
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, 0, 1 * scale);
      ctx.restore();
    }
  }
}
