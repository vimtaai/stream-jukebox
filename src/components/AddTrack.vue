<template>
  <form class="add-track" @submit.prevent="submit">
    <input
      ref="urlInput"
      v-model="url"
      type="url"
      placeholder="Paste a YouTube link…  ( / )"
      aria-label="YouTube link"
      data-add-field
      :disabled="busy"
      @paste="handlePaste"
      @keydown.esc="($event.target.blur(), (url = ''))"
    />
    <button type="submit" class="accent" title="Add sound" aria-label="Add sound" :disabled="busy">
      <img :src="PlusIcon" alt="" />
    </button>
  </form>
</template>

<style scoped>
.add-track {
  display: flex;
  flex-grow: 1;
  gap: var(--spacing-md);
}
</style>

<script setup>
import { nextTick, ref, useTemplateRef } from "vue";

import { lookUpLink } from "../core/store.js";
import { notify, openAddSound } from "../ui.js";

import PlusIcon from "../../assets/icons/plus.svg";

const url = ref("");
const busy = ref(false);
const urlInput = useTemplateRef("urlInput");

async function add(raw) {
  const link = raw.trim();
  if (!link || busy.value) return;
  busy.value = true;
  try {
    const found = await lookUpLink(link);
    if (!found) {
      notify("That doesn't look like a YouTube link.", { tone: "error" });
      return;
    }
    url.value = "";
    openAddSound({ source: found.source, title: found.title, thumbnail: found.thumbnail });
  } finally {
    busy.value = false;
    await nextTick();
  }
}

function submit() {
  add(url.value);
}

function handlePaste(event) {
  const text = event.clipboardData?.getData("text") ?? "";
  if (!text.trim() || url.value.trim()) return;
  event.preventDefault();
  url.value = text.trim();
  add(text);
}

defineExpose({ focus: () => urlInput.value?.focus() });
</script>
