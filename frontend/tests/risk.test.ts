import { describe, expect, it } from "vitest";
import { bandFor, bandColor, colorFor, impactText, pct } from "../lib/risk";

describe("risk helpers", () => {
  it("maps probabilities to bands", () => {
    expect(bandFor(0.1)).toBe("Low"); expect(bandFor(0.5)).toBe("Medium"); expect(bandFor(0.9)).toBe("High");
  });
  it("uses matching colours for probability and band", () => {
    expect(colorFor(0.9)).toBe(bandColor("High")); expect(colorFor(0.1)).toBe(bandColor("Low"));
  });
  it("formats percentages and impacts", () => {
    expect(pct(0.456)).toBe("46%"); expect(pct(0.4567, 1)).toBe("45.7%");
    expect(impactText(0.123)).toBe("+12.3 pts"); expect(impactText(-0.05)).toBe("−5.0 pts");
  });
});
