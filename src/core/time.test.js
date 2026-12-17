import { describe, expect, it } from "vitest";
import { formatTime, parseTime } from "./time.js";

describe("formatTime", () => {
  it("formats minutes and hours", () => {
    expect(formatTime(0)).toBe("0:00");
    expect(formatTime(90)).toBe("1:30");
    expect(formatTime(3723)).toBe("1:02:03");
  });

  it("is empty when no time is set", () => {
    expect(formatTime(undefined)).toBe("");
    expect(formatTime(-1)).toBe("");
  });
});

describe("parseTime", () => {
  it.each([
    ["90", 90],
    ["1:30", 90],
    ["01:02:03", 3723],
    ["1m30s", 90],
    ["2h", 7200],
    ["45s", 45],
  ])("reads %s", (input, seconds) => {
    expect(parseTime(input)).toBe(seconds);
  });

  it("returns undefined for empty input and null for nonsense", () => {
    expect(parseTime("")).toBeUndefined();
    expect(parseTime("  ")).toBeUndefined();
    expect(parseTime("abc")).toBeNull();
    expect(parseTime("1:75")).toBeNull();
  });
});
