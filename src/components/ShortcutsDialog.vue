<template>
  <BaseDialog ref="dialog" title="Keyboard shortcuts" @close="ui.shortcutsOpen = false">
    <table class="shortcuts">
      <tbody>
        <tr v-for="shortcut in SHORTCUTS" :key="shortcut.action">
          <td class="keys">
            <template v-for="(key, i) in shortcut.keys" :key="i">
              <kbd v-if="key !== '…'">{{ key }}</kbd>
              <span v-else>…</span>
            </template>
          </td>
          <td>{{ shortcut.action }}</td>
        </tr>
      </tbody>
    </table>
    <p class="hint">
      Sounds get keys by position in their channel. Give a sound its own key in Edit mode. Shortcuts
      pause while you type in a field.
    </p>
  </BaseDialog>
</template>

<style scoped>
.shortcuts {
  border-collapse: collapse;

  td {
    border-bottom: 1px solid var(--color-border);
    padding: var(--spacing-md);
  }

  .keys {
    white-space: nowrap;
  }
}

kbd {
  background: var(--color-background-control-strong);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  font-family: inherit;
  margin-right: var(--spacing-sm);
  padding: 0 var(--spacing-md);
}

.hint {
  color: var(--color-text-light);
}
</style>

<script setup>
import { useTemplateRef, watch } from "vue";
import { SHORTCUTS } from "../shortcuts.js";
import { ui } from "../ui.js";
import BaseDialog from "./BaseDialog.vue";

const dialog = useTemplateRef("dialog");

watch(
  () => ui.shortcutsOpen,
  (open) => (open ? dialog.value.open() : dialog.value.close()),
);
</script>
