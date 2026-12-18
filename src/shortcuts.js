import { nextTick, onBeforeUnmount, onMounted } from "vue";

import { activeSounds, mixer, setMode, state, stepScene, undo } from "./core/store.js";
import { resolveHotkeys } from "./core/edit.js";
import { focusAddField, notify, ui } from "./ui.js";

/** Shown in the shortcuts dialog. */
export const SHORTCUTS = [
  { keys: ["1", "…", "0"], action: "Play or stop Music sounds, in order" },
  { keys: ["Q", "…", "P", "A", "…", "L"], action: "Play or stop Ambience sounds, in order" },
  { keys: ["Esc"], action: "Fade out everything" },
  { keys: ["Ctrl", "K"], action: "Find and play any sound" },
  { keys: ["["], action: "Previous scene" },
  { keys: ["]"], action: "Next scene" },
  { keys: ["/"], action: "Paste a new link (opens Edit mode)" },
  { keys: ["Ctrl", "Z"], action: "Undo a delete" },
  { keys: ["Alt", "↑ / ↓"], action: "Move the focused sound (Edit mode)" },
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
  if ((event.ctrlKey || event.metaKey) && !event.altKey && key.toLowerCase() === "k") {
    ui.quickPlayOpen = true;
    event.preventDefault();
    return;
  }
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
    if (state.settings.mode !== "edit") setMode("edit");
    nextTick(focusAddField);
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
