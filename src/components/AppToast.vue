<template>
  <Transition name="toast" mode="out-in">
    <div
      v-if="ui.toast"
      :key="ui.toast.id"
      :class="{ toast: true, error: ui.toast.tone === 'error' }"
      role="status"
      aria-live="polite"
    >
      <span class="message">{{ ui.toast.message }}</span>
      <button v-if="ui.toast.undoId" type="button" class="undo" data-undo @click="runUndo">
        Undo
      </button>
      <button type="button" class="muted close" aria-label="Dismiss" @click="dismissToast">
        <img :src="closeIcon" alt="" />
      </button>
    </div>
  </Transition>
</template>

<style scoped>
.toast {
  align-items: center;
  background: var(--color-background-control-strong);
  border: 2px solid var(--color-border);
  border-radius: var(--radius-xl);
  /* Top of the screen, so it never covers the player strip at the bottom. */
  top: calc(4.5rem + env(safe-area-inset-top, 0px));
  box-shadow: 0 8px 24px #0008;
  display: flex;
  gap: var(--spacing-lg);
  left: 50%;
  max-width: calc(100vw - 2rem);
  padding: var(--spacing-sm) var(--spacing-sm) var(--spacing-sm) var(--spacing-xl);
  position: fixed;
  transform: translateX(-50%);
  z-index: 100;

  &.error {
    background: var(--color-negative);
    border-color: var(--color-negative-strong);
  }

  .message {
    font-weight: bold;
  }

  .undo {
    aspect-ratio: auto;
    border-color: var(--color-accent-strong);
    padding: 0 var(--spacing-xl);
  }
}

.toast-enter-active,
.toast-leave-active {
  transition:
    opacity var(--transition-normal),
    transform var(--transition-normal);
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translate(-50%, -1rem);
}
</style>

<script setup>
import { undo } from "../core/store.js";
import { dismissToast, notify, ui } from "../ui.js";
import closeIcon from "../../assets/icons/close.svg";

function runUndo() {
  const entry = undo(ui.toast?.undoId);
  if (entry) notify(`Undone: ${entry.label}`);
  else dismissToast();
}
</script>
