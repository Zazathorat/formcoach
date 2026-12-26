import { CUES, CueId } from "./exercises";

/**
 * Throttled Web Speech API coach. Repeating the same cue is suppressed
 * for `sameCueGapMs`, and any two utterances are at least `minGapMs` apart,
 * so the coach never talks over itself.
 */
export class SpeechCoach {
  enabled = true;
  private lastAny = -Infinity;
  private lastByCue = new Map<string, number>();

  constructor(
    private readonly minGapMs = 1800,
    private readonly sameCueGapMs = 5000,
    private readonly now: () => number = () => performance.now(),
  ) {}

  /** Returns true if the phrase was (or would be) spoken. */
  say(key: string, text: string, opts: { force?: boolean } = {}): boolean {
    if (!this.enabled) return false;
    const t = this.now();
    if (!opts.force) {
      if (t - this.lastAny < this.minGapMs) return false;
      if (t - (this.lastByCue.get(key) ?? -Infinity) < this.sameCueGapMs) return false;
    }
    this.lastAny = t;
    this.lastByCue.set(key, t);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 1.08;
      u.pitch = 1;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    }
    return true;
  }

  cue(id: CueId): boolean {
    return this.say(id, CUES[id].speech);
  }

  count(n: number): boolean {
    return this.say(`count-${n}`, String(n), { force: true });
  }
}
