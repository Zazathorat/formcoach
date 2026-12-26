import { describe, expect, it } from "vitest";
import { SpeechCoach } from "../speech";

describe("SpeechCoach throttling", () => {
  it("suppresses repeats and enforces a global gap", () => {
    let now = 0;
    const s = new SpeechCoach(1000, 4000, () => now);
    expect(s.cue("go_deeper")).toBe(true);
    now = 500;
    expect(s.cue("chest_up")).toBe(false); // global gap
    now = 1500;
    expect(s.cue("go_deeper")).toBe(false); // same cue gap
    expect(s.cue("chest_up")).toBe(true);
    now = 6000;
    expect(s.cue("go_deeper")).toBe(true);
  });
  it("rep counts are always spoken", () => {
    const now = 0;
    const s = new SpeechCoach(1000, 4000, () => now);
    s.cue("go_deeper");
    expect(s.count(1)).toBe(true);
  });
  it("can be disabled", () => {
    const s = new SpeechCoach(0, 0, () => 0);
    s.enabled = false;
    expect(s.cue("good_rep")).toBe(false);
  });
});
