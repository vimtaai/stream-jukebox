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

const YT_ENDED = 0;
const END_CHECK_MS = 250;
let apiPromise = null;

/** Loads the YouTube IFrame Player API once. */
function loadApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  apiPromise ??= new Promise((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      resolve(window.YT);
    };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => {
      apiPromise = null;
      reject(new Error("Could not load the YouTube player"));
    };
    document.head.append(script);
  });
  return apiPromise;
}

/** @type {import("./provider.js").Provider} */
export const youtubeProvider = {
  id: "youtube",

  parse: parseYouTubeUrl,

  async fetchMetadata(source) {
    const watchUrl = `https://www.youtube.com/watch?v=${source.id}`;
    const thumbnail = `https://i.ytimg.com/vi/${source.id}/hqdefault.jpg`;
    try {
      const response = await fetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`,
      );
      if (!response.ok) throw new Error(`oEmbed answered ${response.status}`);
      const data = await response.json();
      return { title: data.title, thumbnail: data.thumbnail_url ?? thumbnail };
    } catch (error) {
      console.warn("Could not fetch YouTube metadata:", error);
      return { thumbnail };
    }
  },

  async createPlayer(source, container, events) {
    const YT = await loadApi();
    const target = document.createElement("div");
    container.append(target);

    return new Promise((resolve, reject) => {
      let ready = false;
      let endTimer = null;
      let endReported = false;
      // The player's own "end" setting only works on the first pass, so loops
      // would run past it. Watch the time instead; reads source.end live so an
      // edit applies to a sound that is already playing.
      const checkEnd = () => {
        if (typeof source.end !== "number") return;
        const pastEnd = player.getCurrentTime?.() >= source.end;
        if (pastEnd && !endReported) {
          endReported = true;
          events.onEnded?.();
        } else if (!pastEnd) {
          endReported = false;
        }
      };
      const player = new YT.Player(target, {
        videoId: source.id,
        width: "100%",
        height: "100%",
        playerVars: {
          autoplay: 0,
          controls: 1,
          playsinline: 1,
          rel: 0,
          start: source.start,
          origin: window.location.origin,
        },
        events: {
          onReady: () => {
            ready = true;
            endTimer = setInterval(checkEnd, END_CHECK_MS);
            events.onReady?.();
            resolve({
              play: () => player.playVideo(),
              pause: () => player.pauseVideo(),
              seek: (seconds) => {
                endReported = false;
                player.seekTo(seconds, true);
              },
              cue: () => {
                endReported = false;
                player.cueVideoById({ videoId: source.id, startSeconds: source.start ?? 0 });
              },
              setVolume: (volume) => player.setVolume(volume),
              getCurrentTime: () => player.getCurrentTime?.() ?? 0,
              getDuration: () => player.getDuration?.() ?? 0,
              destroy: () => {
                clearInterval(endTimer);
                player.destroy();
              },
            });
          },
          onStateChange: (event) => {
            if (event.data === YT_ENDED && !endReported) events.onEnded?.();
          },
          onError: (event) => {
            const error = new Error(`YouTube player error ${event.data}`);
            if (ready) events.onError?.(error);
            else {
              player.destroy();
              reject(error);
            }
          },
        },
      });
    });
  },
};
