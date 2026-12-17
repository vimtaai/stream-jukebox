import { youtubeProvider } from "./youtube.js";

/** @type {Record<string, import("./provider.js").Provider>} */
export const providers = { youtube: youtubeProvider };

/**
 * Finds the provider that understands a pasted link.
 * @param {string} input
 */
export function parseSource(input) {
  for (const provider of Object.values(providers)) {
    const source = provider.parse(input);
    if (source) return source;
  }
  return null;
}
