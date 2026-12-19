import { onBeforeUnmount, onMounted } from "vue";

import { activeSounds, mixer, stepScene, undo } from "./core/store.js";
import { resolveHotkeys } from "./core/edit.js";
import { addLinks, hasKnownLink } from "./add-links.js";
import { linksFrom, notify, ui } from "./ui.js";

/** Shown in the shortcuts dialog. */
export const SHORTCUTS = [
  { keys: ["1", "…", "0"], action: "Play or stop Music sounds, in order" },
  { keys: ["Q", "…", "P", "A", "…", "L"], action: "Play or stop Ambience sounds, in order" },
  { keys: ["Esc"], action: "Fade out everything" },
  { keys: ["["], action: "Previous scene" },
  { keys: ["]"], action: "Next scene" },
  { keys: ["Ctrl", "V"], action: "Add a copied YouTube link" },
  { keys: ["/"], action: "Open the add-a-link box" },
  { keys: ["Ctrl", "Z"], action: "Undo a delete" },
  { keys: ["?"], action: "Show this list" },
];

/** @param {EventTarget | null} target */
function isTyping(target) {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true;
  if (target instanceof HTMLInputElement) {
    return !["range", "checkbox", "radio", "button"].includes(target.type);
  }
  return false;
}

/** @param {KeyboardEvent} event */
function handleKeydown(event) {
  if (event.defaultPrevented || event.isComposing) return;
  if (document.querySelector("dialog[open]")) return;

  const key = event.key;
  if (isTyping(event.target)) return;

  if ((event.ctrlKey || event.metaKey) && !event.altKey && key.toLowerCase() === "z") {
    if (event.shiftKey) return;
    const entry = undo();
    if (entry) notify(`Undone: ${entry.label}`);
    event.preventDefault();
    return;
  }
  if (event.ctrlKey || event.metaKey || event.altKey) return;

  if (key === "Escape") {
    mixer.stopAll();
  } else if (key === "[") {
    stepScene(-1);
  } else if (key === "]") {
    stepScene(1);
  } else if (key === "/") {
    ui.addLinkOpen = true;
  } else if (key === "?") {
    ui.shortcutsOpen = true;
  } else {
    const soundId = resolveHotkeys(activeSounds()).get(key.toLowerCase());
    if (!soundId) return;
    mixer.toggle(soundId);
  }
  event.preventDefault();
}

/**
 * Pasting a YouTube link anywhere outside a text field adds it.
 * @param {ClipboardEvent} event
 */
function handlePaste(event) {
  const target = event.target;
  if (isTyping(target) && !(target instanceof HTMLSelectElement)) return;
  if (document.querySelector("dialog[open]")) return;
  const links = linksFrom(event.clipboardData);
  if (!hasKnownLink(links)) return;
  event.preventDefault();
  addLinks(links);
}

/** Installs the global keyboard shortcuts and paste handler while the calling component lives. */
export function useShortcuts() {
  onMounted(() => {
    window.addEventListener("keydown", handleKeydown);
    window.addEventListener("paste", handlePaste);
  });
  onBeforeUnmount(() => {
    window.removeEventListener("keydown", handleKeydown);
    window.removeEventListener("paste", handlePaste);
  });
}
