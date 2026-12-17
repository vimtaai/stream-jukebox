import { reactive } from "vue";

/**
 * Screen-only state shared between components (not saved).
 */
export const ui = reactive({
  /** The sound open in the edit drawer. @type {string | null} */
  selectedSoundId: null,
  /** Channel that pasted links are added to in Edit mode. @type {"music" | "ambience"} */
  addChannel: "music",
  /** @type {null | { id: number, message: string, undoId?: string, tone?: "error" }} */
  toast: null,
  shortcutsOpen: false,
  quickPlayOpen: false,
  /** Board whose name is being edited in the tabs. @type {string | null} */
  renamingBoardId: null,
});

let toastTimer = null;
let toastId = 0;

/**
 * Shows a short message at the bottom of the screen.
 * @param {string} message
 * @param {{ undoId?: string, tone?: "error", seconds?: number }} [options]
 */
export function notify(message, options = {}) {
  clearTimeout(toastTimer);
  const { seconds = options.undoId ? 8 : 4, ...rest } = options;
  ui.toast = { id: ++toastId, message, ...rest };
  toastTimer = setTimeout(() => (ui.toast = null), seconds * 1000);
}

export function dismissToast() {
  clearTimeout(toastTimer);
  ui.toast = null;
}

/** @param {string | null} soundId */
export function selectSound(soundId) {
  ui.selectedSoundId = soundId;
}

/** Focuses the "paste a link" field. */
export function focusAddField() {
  document.querySelector("[data-add-field]")?.focus();
}

/** Reads links out of a drag-and-drop or paste. */
export function linksFrom(dataTransfer) {
  const text = dataTransfer?.getData("text/uri-list") || dataTransfer?.getData("text/plain") || "";
  return text
    .split(/\s+/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"));
}
