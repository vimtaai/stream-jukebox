import { onBeforeUnmount, onMounted } from "vue";

import { activeSounds, mixer, stepBoard, undo } from "./core/store.js";
import { resolveHotkeys } from "./core/edit.js";
import { focusAddField, notify, ui } from "./ui.js";

/** Shown in the shortcuts dialog. */
export const SHORTCUTS = [
  { keys: ["1", "…", "9", "0"], action: "Play or stop the first ten sounds" },
  { keys: ["A", "…", "Z"], action: "Play or stop a sound with that hotkey" },
  { keys: ["Esc"], action: "Fade out everything" },
  { keys: ["["], action: "Previous board" },
  { keys: ["]"], action: "Next board" },
  { keys: ["/"], action: "Paste a new link" },
  { keys: ["Ctrl", "Z"], action: "Undo a delete" },
  { keys: ["Alt", "↑ / ↓"], action: "Move the focused sound" },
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
  if (isTyping(event.target)) return;

  const key = event.key;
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
    stepBoard(-1);
  } else if (key === "]") {
    stepBoard(1);
  } else if (key === "/") {
    focusAddField();
  } else if (key === "?") {
    ui.shortcutsOpen = true;
  } else {
    const soundId = resolveHotkeys(activeSounds()).get(key.toLowerCase());
    if (!soundId) return;
    mixer.toggle(soundId);
  }
  event.preventDefault();
}

/** Installs the global keyboard shortcuts while the calling component lives. */
export function useShortcuts() {
  onMounted(() => window.addEventListener("keydown", handleKeydown));
  onBeforeUnmount(() => window.removeEventListener("keydown", handleKeydown));
}
