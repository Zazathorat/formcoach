"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowRight, Play, ShieldCheck, Gauge, Mic, LineChart, Repeat, ScanFace, Cpu, Sparkles,
} from "lucide-react";

function Github(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      <path d="M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.56v-2c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.38-5.26 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  );
}
import { Button } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/card";
import { springs } from "@/lib/utils";

const words = ["Your", "AI", "personal", "trainer,"];
const words2 = ["right", "in", "your", "browser."];

const features = [
  { Icon: ScanFace, title: "33-point pose tracking", body: "MediaPipe Pose Landmarker runs on your GPU via WebGL, every single frame." },
  { Icon: Repeat, title: "Automatic rep counting", body: "Joint-angle state machines with hysteresis count squats, push-ups and curls." },
  { Icon: Mic, title: "Spoken form cues", body: "“Knees out”, “go deeper”, “keep your back straight”, via the Web Speech API." },
  { Icon: LineChart, title: "Session analytics", body: "Per-rep form score, depth, tempo and a joint-angle timeline when you finish." },
  { Icon: Gauge, title: "Real-time on-device", body: "Live FPS and inference latency on screen. No server round-trips." },
  { Icon: ShieldCheck, title: "Private by design", body: "Video never leaves your device. No uploads, no accounts, no API keys." },
];

const steps = [
  { n: "01", title: "Detect", body: "Each video frame goes to the pose model, which returns 33 body landmarks with visibility scores." },
  { n: "02", title: "Measure", body: "Joint angles (knee, elbow, hip line) are computed from the landmarks, aspect-corrected and smoothed." },
  { n: "03", title: "Count", body: "A state machine with hysteresis detects lockout, bottom and back to lockout. That's one rep." },
  { n: "04", title: "Coach", body: "Debounced rules catch faults mid-rep, score each rep and speak a cue." },
];

export function Landing() {
  const reduce = useReducedMotion();
  const word = {
    hidden: { opacity: 0, y: reduce ? 0 : 40, rotateX: reduce ? 0 : -60, filter: "blur(8px)" },
    show: { opacity: 1, y: 0, rotateX: 0, filter: "blur(0px)", transition: springs.bouncy },
  };
  const rise = {
    hidden: { opacity: 0, y: reduce ? 0 : 24 },
    show: { opacity: 1, y: 0, transition: springs.gentle },
  };
  return (
    <main className="relative">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-brand to-brand-2 shadow-[0_0_24px_rgba(124,92,255,0.6)]">
            <Sparkles className="size-4.5 text-white" />
          </span>
          <span className="font-display text-lg font-bold tracking-tight">FormCoach</span>
        </Link>
        <div className="flex items-center gap-1 sm:gap-2">
          <Button variant="ghost" size="sm" asChild>
            <a href="#how">How it works</a>
          </Button>
          <Button variant="glass" size="sm" asChild>
            <a href="https://github.com/Zazathorat/formcoach" target="_blank" rel="noreferrer">
              <Github /> <span className="hidden sm:inline">GitHub</span>
            </a>
          </Button>
        </div>
      </nav>

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-4 pb-16 pt-10 sm:px-6 sm:pt-16">
        <motion.div initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.07 } } }} className="text-center">
          <motion.div variants={rise} className="flex justify-center">
            <Badge className="border-white/15 bg-white/[0.06] py-1.5 pl-1.5 pr-3">
              <span className="rounded-full bg-lime px-2 py-0.5 text-[11px] font-semibold text-black">NEW</span>
              Real-time pose AI · zero servers
            </Badge>
          </motion.div>
          <h1 className="mx-auto mt-7 max-w-4xl font-display text-5xl font-extrabold leading-[1.02] tracking-tight sm:text-7xl" style={{ perspective: 800 }}>
            <span className="block">
              {words.map((w) => (
                <motion.span key={w} variants={word} className="mr-[0.25em] inline-block">
                  {w}
                </motion.span>
              ))}
            </span>
            <span className="block">
              {words2.map((w) => (
                <motion.span key={w} variants={word} className="text-gradient mr-[0.25em] inline-block pb-2">
                  {w}
                </motion.span>
              ))}
            </span>
          </h1>
          <motion.p variants={rise} className="mx-auto mt-6 max-w-2xl text-lg text-ink-2">
            FormCoach watches you through your webcam, counts every squat, push-up and curl, and tells you how to fix your
            form as you move. All on your device.
          </motion.p>
          <motion.div variants={rise} className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button size="lg" asChild>
              <Link href="/coach">
                Start training <ArrowRight />
              </Link>
            </Button>
            <Button size="lg" variant="glass" asChild>
              <Link href="/coach">
                <Play /> Try the demo, no camera needed
              </Link>
            </Button>
          </motion.div>
          <motion.div variants={rise} className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-ink-3">
            <span className="flex items-center gap-1.5"><Cpu className="size-3.5" /> WebGL GPU inference</span>
            <span className="flex items-center gap-1.5"><ShieldCheck className="size-3.5" /> No uploads</span>
            <span className="flex items-center gap-1.5"><Gauge className="size-3.5" /> ~7–12 ms per frame on a laptop GPU</span>
          </motion.div>
        </motion.div>

        {/* Hero visual */}
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 60, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ ...springs.gentle, delay: 0.5 }}
          className="relative mx-auto mt-16 max-w-4xl"
        >
          <div className="absolute -inset-6 -z-10 rounded-[40px] bg-gradient-to-r from-brand/30 via-brand-2/20 to-lime/20 blur-3xl" />
          <Card className="overflow-hidden p-2">
            <div className="relative overflow-hidden rounded-[20px] bg-black">
              {/* Real capture of the app tracking the bundled push-up demo clip. */}
              <Image
                src="/hero.png"
                alt="FormCoach tracking a push-up: skeleton overlay, rep counter, form score and live feedback"
                width={2160}
                height={1071}
                priority
                sizes="(max-width: 900px) 100vw, 900px"
                className="h-auto w-full"
              />
              <motion.div
                initial={reduce ? false : { opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ ...springs.bouncy, delay: 1.5 }}
                className="absolute bottom-4 left-4 right-4 flex items-center justify-between rounded-2xl border border-white/10 bg-black/60 px-4 py-3 text-sm backdrop-blur-md"
              >
                <span className="text-ink-2">Real capture: push-up demo clip, tracked in the browser</span>
                <Link href="/coach" className="flex items-center gap-1 font-medium text-brand-2 hover:underline">
                  Launch <ArrowRight className="size-4" />
                </Link>
              </motion.div>
            </div>
          </Card>
        </motion.div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <motion.h2
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={springs.gentle}
          className="text-center font-display text-3xl font-bold tracking-tight sm:text-4xl"
        >
          A coach that <span className="text-gradient-lime">actually watches</span>
        </motion.h2>
        <motion.div
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-60px" }}
          variants={{ show: { transition: { staggerChildren: 0.07 } } }}
          className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {features.map((f) => (
            <motion.div
              key={f.title}
              variants={{ hidden: { opacity: 0, y: 30, scale: 0.96 }, show: { opacity: 1, y: 0, scale: 1, transition: springs.gentle } }}
              whileHover={reduce ? undefined : { y: -6, scale: 1.02 }}
              transition={springs.bouncy}
            >
              <Card className="group h-full p-6 transition-colors hover:border-white/15">
                <div className="grid size-11 place-items-center rounded-2xl bg-gradient-to-br from-brand/25 to-brand-2/20 ring-1 ring-white/10 transition-shadow group-hover:shadow-[0_0_30px_rgba(124,92,255,0.45)]">
                  <f.Icon className="size-5 text-white" />
                </div>
                <h3 className="mt-5 font-semibold">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-2">{f.body}</p>
              </Card>
            </motion.div>
          ))}
        </motion.div>
      </section>

      {/* How it works */}
      <section id="how" className="mx-auto max-w-6xl scroll-mt-10 px-4 py-16 sm:px-6">
        <motion.h2
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={springs.gentle}
          className="font-display text-3xl font-bold tracking-tight sm:text-4xl"
        >
          How it works
        </motion.h2>
        <div className="mt-10 grid gap-4 md:grid-cols-4">
          {steps.map((s, i) => (
            <motion.div
              key={s.n}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ ...springs.gentle, delay: reduce ? 0 : i * 0.1 }}
            >
              <Card className="h-full p-6">
                <div className="font-mono text-sm text-brand-2">{s.n}</div>
                <h3 className="mt-3 font-display text-xl font-bold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-2">{s.body}</p>
              </Card>
            </motion.div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-4 pb-24 pt-8 sm:px-6">
        <motion.div initial={{ opacity: 0, scale: 0.95 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={springs.gentle}>
          <Card className="relative overflow-hidden p-10 text-center sm:p-14">
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-brand/20 via-transparent to-lime/10" />
            <h2 className="relative font-display text-3xl font-bold tracking-tight sm:text-5xl">Ready for your first set?</h2>
            <p className="relative mx-auto mt-4 max-w-lg text-ink-2">It takes five seconds. Allow the camera, step back, and start moving.</p>
            <div className="relative mt-8 flex justify-center">
              <Button size="lg" variant="lime" asChild>
                <Link href="/coach">
                  Start training <ArrowRight />
                </Link>
              </Button>
            </div>
          </Card>
        </motion.div>
        <footer className="mt-12 text-center text-xs text-ink-3">
          Built with Next.js, MediaPipe and Motion. Demo clips from Pexels. Not medical advice.
        </footer>
      </section>
    </main>
  );
}
