<template>
  <BaseDialog
    ref="dialog"
    title="Add a YouTube link"
    @close="ui.addLinkOpen = false"
    @submit="submit"
  >
    <input
      ref="field"
      v-model="text"
      type="url"
      inputmode="url"
      class="link"
      placeholder="Paste a YouTube link"
      aria-label="YouTube link"
      data-add-field
    />
    <template #footer>
      <button type="button" class="text" @click="dialog.close()">Cancel</button>
      <button type="submit" class="text accent" :disabled="!text.trim()" data-add-submit>
        Add
      </button>
    </template>
  </BaseDialog>
</template>

<style scoped>
.link {
  border-radius: var(--radius-md);
  height: var(--touch);
  width: 100%;
}
</style>

<script setup>
import { nextTick, ref, useTemplateRef, watch } from "vue";

import { addLinks, splitLinks } from "../add-links.js";
import { ui } from "../ui.js";
import BaseDialog from "./BaseDialog.vue";

const dialog = useTemplateRef("dialog");
const field = useTemplateRef("field");
const text = ref("");

watch(
  () => ui.addLinkOpen,
  async (open) => {
    if (!open) return dialog.value.close();
    text.value = "";
    dialog.value.open();
    await nextTick();
    field.value?.focus();
  },
);

function submit() {
  const links = splitLinks(text.value);
  dialog.value.close();
  addLinks(links);
}
</script>
