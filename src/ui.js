import { reactive } from "vue";

/**
 * Screen-only state shared between components (not saved).
 */
export const ui = reactive({
  /** @type {null | { mode: "add", draft: object } | { mode: "edit", soundId: string }} */
  editor: null,
  /** @type {null | { id: number, message: string, undoId?: string, tone?: "error" }} */
  toast: null,
  shortcutsOpen: false,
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

/** @param {object} draft Sound fields found from a link. */
export function openAddSound(draft) {
  ui.editor = { mode: "add", draft };
}

/** @param {string} soundId */
export function openEditSound(soundId) {
  ui.editor = { mode: "edit", soundId };
}

export function closeEditor() {
  ui.editor = null;
}

/** Focuses the "paste a link" field. */
export function focusAddField() {
  document.querySelector("[data-add-field]")?.focus();
}
