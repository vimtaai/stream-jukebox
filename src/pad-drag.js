import { ref } from "vue";

/** Data type that marks a drag as one of our own pads, not a dropped link. */
export const PAD_TYPE = "application/x-jukebox-sound";

/** Id of the pad being dragged in Play mode, or null. */
export const draggedPad = ref(null);

/** Whether a drag event carries one of our pads. */
export function isPadDrag(event) {
  return [...(event.dataTransfer?.types ?? [])].includes(PAD_TYPE);
}
