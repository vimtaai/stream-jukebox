import { addSoundFromLink, state } from "./core/store.js";
import { parseSource } from "./providers/index.js";
import { notify, selectSound } from "./ui.js";

let busy = false;

/** Splits pasted text into candidate links. */
export function splitLinks(text) {
  return (text ?? "").split(/\s+/).filter(Boolean);
}

/** True if any of the links is one a provider understands. */
export function hasKnownLink(links) {
  return links.some((link) => parseSource(link));
}

/**
 * Adds every understood link to Music in the active scene and opens the last
 * one in the editor (in Edit mode).
 * @param {string[]} links
 */
export async function addLinks(links) {
  if (busy || links.length === 0) return;
  busy = true;
  try {
    let last = null;
    for (const link of links) {
      const sound = await addSoundFromLink(link, { channel: "music" });
      if (sound) last = sound;
    }
    if (!last) {
      notify("That doesn't look like a YouTube link.", { tone: "error" });
      return;
    }
    if (state.settings.mode === "edit") selectSound(last.id);
    notify(`Added "${last.title}"`);
  } finally {
    busy = false;
  }
}

/**
 * The add button and the / key: reads a link from the clipboard, or asks for
 * one where the browser won't share the clipboard.
 */
export async function addFromClipboard() {
  let text = "";
  try {
    text = await navigator.clipboard.readText();
  } catch {
    // No clipboard access (permission denied or unsupported): ask instead.
  }
  let links = splitLinks(text);
  if (!hasKnownLink(links)) {
    links = splitLinks(window.prompt("Paste a YouTube link to add it:") ?? "");
  }
  await addLinks(links);
}
