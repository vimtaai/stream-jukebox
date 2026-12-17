/**
 * Formats seconds as "m:ss" or "h:mm:ss".
 * @param {number | undefined} seconds
 * @returns {string} Empty string when no time is set.
 */
export function formatTime(seconds) {
  if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds < 0) return "";
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

/**
 * Reads a time typed by a person: "90", "1:30", "1:02:03" or "1m30s".
 * @param {string} text
 * @returns {number | undefined | null} Seconds, undefined when empty, null when unreadable.
 */
export function parseTime(text) {
  const value = String(text ?? "").trim();
  if (value === "") return undefined;
  if (/^\d+(\.\d+)?$/.test(value)) return Math.floor(Number(value));
  if (/^\d+(:[0-5]?\d){1,2}$/.test(value)) {
    return value.split(":").reduce((total, part) => total * 60 + Number(part), 0);
  }
  const match = /^(?:(\d+)h)?\s*(?:(\d+)m)?\s*(?:(\d+)s)?$/i.exec(value);
  if (match && match[0]) {
    const [, h = 0, m = 0, s = 0] = match;
    return Number(h) * 3600 + Number(m) * 60 + Number(s);
  }
  return null;
}
