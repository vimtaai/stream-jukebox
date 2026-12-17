const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

const WATCH_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
]);
const SHORT_HOSTS = new Set(["youtu.be", "www.youtu.be"]);
const PATH_PREFIXES = ["embed", "shorts", "live", "v", "e"];

/**
 * Reads a YouTube start time such as "90", "90s" or "1h2m3s".
 * @param {string | null} value
 * @returns {number | undefined} Seconds, or undefined if missing or unreadable.
 */
export function parseStartTime(value) {
  if (!value) return undefined;
  if (/^\d+$/.test(value)) return Number(value);
  const match = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(value);
  if (!match || !match[0]) return undefined;
  const [, h = 0, m = 0, s = 0] = match;
  return Number(h) * 3600 + Number(m) * 60 + Number(s);
}

/**
 * Turns any common YouTube link into a source reference.
 * @param {string} input
 * @returns {import("./provider.js").SourceRef | null}
 */
export function parseYouTubeUrl(input) {
  let url;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;

  const host = url.hostname.toLowerCase();
  const segments = url.pathname.split("/").filter(Boolean);
  let id = null;

  if (SHORT_HOSTS.has(host)) {
    id = segments[0] ?? null;
  } else if (WATCH_HOSTS.has(host)) {
    if (segments[0] === "watch") {
      id = url.searchParams.get("v");
    } else if (PATH_PREFIXES.includes(segments[0])) {
      id = segments[1] ?? null;
    }
  }

  if (!id || !VIDEO_ID.test(id)) return null;

  /** @type {import("./provider.js").SourceRef} */
  const source = { provider: "youtube", id };
  const start = parseStartTime(url.searchParams.get("t") ?? url.searchParams.get("start"));
  if (start !== undefined) source.start = start;
  return source;
}
