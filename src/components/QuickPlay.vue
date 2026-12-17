<template>
  <BaseDialog ref="dialog" title="Find and play" @close="ui.quickPlayOpen = false" @submit="pick()">
    <input
      ref="queryInput"
      v-model="query"
      type="search"
      class="query"
      placeholder="Type part of a sound's name"
      aria-label="Search sounds"
      role="combobox"
      aria-controls="quick-play-results"
      :aria-activedescendant="results[cursor] ? `quick-play-${results[cursor].id}` : undefined"
      data-quick-play-input
      @keydown.down.prevent="moveCursor(1)"
      @keydown.up.prevent="moveCursor(-1)"
    />
    <ul id="quick-play-results" class="results" role="listbox">
      <li
        v-for="(sound, index) in results"
        :id="`quick-play-${sound.id}`"
        :key="sound.id"
        role="option"
        :aria-selected="index === cursor"
        :class="{ result: true, current: index === cursor, [sound.channel]: true }"
        @mousemove="cursor = index"
        @click="pick(sound)"
      >
        <span class="dot" aria-hidden="true"></span>
        <span class="title">{{ sound.title }}</span>
        <span class="where"
          >{{ boardName(sound.boardId) }} · {{ channelLabel(sound.channel) }}</span
        >
        <span v-if="mixer.isActive(sound.id)" class="state">Playing</span>
      </li>
      <li v-if="results.length === 0" class="none">No sound matches "{{ query }}".</li>
    </ul>
    <p class="hint">↑ ↓ to choose, Enter to play or stop. Searches every board.</p>
  </BaseDialog>
</template>

<style scoped>
.query {
  border-radius: var(--radius-md);
  height: var(--touch);
}

.results {
  display: flex;
  flex-direction: column;
  gap: 2px;
  list-style: none;
  max-height: 50dvh;
  overflow-y: auto;
}

.result {
  align-items: center;
  border-radius: var(--radius-md);
  cursor: pointer;
  display: flex;
  gap: var(--spacing-md);
  min-height: var(--touch);
  padding: 0 var(--spacing-md);

  &.music {
    --channel: var(--color-music);
  }

  &.ambience {
    --channel: var(--color-ambience);
  }

  &.current {
    background: var(--color-background-control-strong);
  }

  .dot {
    background: var(--channel);
    border-radius: 50%;
    flex-shrink: 0;
    height: 8px;
    width: 8px;
  }

  .title {
    flex: 1;
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .where {
    color: var(--color-text-light);
    font-size: 0.85rem;
    white-space: nowrap;
  }

  .state {
    color: var(--channel);
    font-size: 0.7rem;
    font-weight: 700;
    text-transform: uppercase;
  }
}

.none,
.hint {
  color: var(--color-text-light);
}

.none {
  padding: var(--spacing-md);
}
</style>

<script setup>
import { computed, nextTick, ref, useTemplateRef, watch } from "vue";

import { mixer, state } from "../core/store.js";
import { ui } from "../ui.js";
import { channelLabel } from "../sound-view.js";
import BaseDialog from "./BaseDialog.vue";

const dialog = useTemplateRef("dialog");
const queryInput = useTemplateRef("queryInput");
const query = ref("");
const cursor = ref(0);

/** Active board first, then the others, each in board order. */
const results = computed(() => {
  const words = query.value.toLowerCase().split(/\s+/).filter(Boolean);
  const boardOrder = new Map(state.boards.map((b, i) => [b.id, i]));
  return state.sounds
    .filter((s) => words.every((w) => s.title.toLowerCase().includes(w)))
    .sort((a, b) => {
      const rank = (s) => (s.boardId === state.activeBoardId ? -1 : boardOrder.get(s.boardId));
      return rank(a) - rank(b);
    })
    .slice(0, 50);
});

watch(query, () => (cursor.value = 0));

watch(
  () => ui.quickPlayOpen,
  async (open) => {
    if (!open) return dialog.value.close();
    query.value = "";
    dialog.value.open();
    await nextTick();
    queryInput.value?.focus();
  },
);

const boardName = (boardId) => state.boards.find((b) => b.id === boardId)?.name ?? "";

function moveCursor(delta) {
  const count = results.value.length;
  if (count) cursor.value = (cursor.value + delta + count) % count;
}

function pick(sound = results.value[cursor.value]) {
  if (!sound) return;
  mixer.toggle(sound.id);
  dialog.value.close();
}
</script>
