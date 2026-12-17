<template>
  <dialog
    ref="dialog"
    class="base-dialog"
    :aria-labelledby="titleId"
    @close="emit('close')"
    @mousedown.self="close"
  >
    <form class="panel" method="dialog" @submit.prevent="emit('submit')">
      <header class="header">
        <strong :id="titleId" class="title">{{ title }}</strong>
        <button type="button" class="muted" aria-label="Close" @click="close">
          <img :src="closeIcon" alt="" />
        </button>
      </header>
      <div class="body">
        <slot />
      </div>
      <footer v-if="$slots.footer" class="footer">
        <slot name="footer" />
      </footer>
    </form>
  </dialog>
</template>

<style scoped>
.base-dialog {
  background: transparent;
  border: none;
  color: var(--color-text);
  margin: auto;
  max-height: calc(100dvh - 2rem);
  max-width: min(560px, calc(100vw - 2rem));
  padding: 0;
  width: 100%;

  &::backdrop {
    background: var(--color-background-overlay);
  }
}

.panel {
  background: var(--color-background-control);
  border: 2px solid var(--color-border);
  border-radius: var(--radius-xl);
  display: flex;
  flex-direction: column;
}

.header {
  align-items: center;
  border-bottom: 1px solid var(--color-border);
  display: flex;
  font-size: 1.15rem;
  justify-content: space-between;
  padding: var(--spacing-sm) var(--spacing-lg);
}

.body {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-xl);
  overflow-y: auto;
  padding: var(--spacing-xl) var(--spacing-lg);
}

.footer {
  border-top: 1px solid var(--color-border);
  display: flex;
  gap: var(--spacing-md);
  justify-content: flex-end;
  padding: var(--spacing-lg);
}
</style>

<script setup>
import { useId, useTemplateRef } from "vue";
import closeIcon from "../../assets/icons/close.svg";

defineProps({ title: { type: String, required: true } });
const emit = defineEmits(["close", "submit"]);

const dialog = useTemplateRef("dialog");
const titleId = useId();

function open() {
  if (!dialog.value.open) dialog.value.showModal();
}

function close() {
  if (dialog.value?.open) dialog.value.close();
}

defineExpose({ open, close });
</script>
