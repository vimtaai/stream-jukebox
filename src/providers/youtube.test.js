import { describe, expect, it } from "vitest";
import { parseStartTime, parseYouTubeUrl } from "./youtube.js";

const ID = "dQw4w9WgXcQ";

describe("parseYouTubeUrl", () => {
  it.each([
    `https://www.youtube.com/watch?v=${ID}`,
    `https://youtube.com/watch?v=${ID}&list=PL123&index=2`,
    `https://m.youtube.com/watch?v=${ID}`,
    `https://music.youtube.com/watch?v=${ID}&feature=share`,
    `https://youtu.be/${ID}`,
    `https://youtu.be/${ID}?si=abcdef`,
    `https://www.youtube.com/embed/${ID}`,
    `https://www.youtube-nocookie.com/embed/${ID}?rel=0`,
    `https://www.youtube.com/shorts/${ID}`,
    `https://www.youtube.com/live/${ID}?feature=share`,
    `http://www.youtube.com/watch?v=${ID}`,
    `  https://www.youtube.com/watch?v=${ID}  `,
  ])("reads the video id from %s", (url) => {
    expect(parseYouTubeUrl(url)).toEqual({ provider: "youtube", id: ID });
  });

  it.each([
    "",
    "not a url",
    `www.youtube.com/watch?v=${ID}`,
    "https://www.youtube.com/",
    "https://www.youtube.com/watch",
    "https://www.youtube.com/watch?v=tooShort",
    "https://www.youtube.com/@somechannel",
    "https://www.youtube.com/playlist?list=PL123",
    `https://example.com/watch?v=${ID}`,
    `https://notyoutube.com/watch?v=${ID}`,
    `javascript:alert("${ID}")`,
  ])("rejects %j", (input) => {
    expect(parseYouTubeUrl(input)).toBeNull();
  });

  it("keeps the start time from the link", () => {
    expect(parseYouTubeUrl(`https://youtu.be/${ID}?t=95`)).toEqual({
      provider: "youtube",
      id: ID,
      start: 95,
    });
    expect(parseYouTubeUrl(`https://www.youtube.com/watch?v=${ID}&t=1m30s`)?.start).toBe(90);
    expect(parseYouTubeUrl(`https://www.youtube.com/embed/${ID}?start=12`)?.start).toBe(12);
  });
});

describe("parseStartTime", () => {
  it.each([
    ["42", 42],
    ["42s", 42],
    ["2m", 120],
    ["1h2m3s", 3723],
  ])("reads %s as %i seconds", (value, seconds) => {
    expect(parseStartTime(value)).toBe(seconds);
  });

  it.each([null, "", "abc", "1x"])("ignores %j", (value) => {
    expect(parseStartTime(value)).toBeUndefined();
  });
});
