<template>
  <BaseDialog
    ref="dialog"
    :title="isAdding ? 'Add sound' : 'Edit sound'"
    @close="closeEditor"
    @submit="save"
  >
    <div class="preview">
      <img :src="thumbnailUrl" alt="" class="thumbnail" />
      <a :href="watchUrl" target="_blank" rel="noopener" class="link">Open on YouTube</a>
    </div>

    <label class="field">
      <span class="label">Title</span>
      <input ref="titleInput" v-model="form.title" type="text" required data-sound-title />
    </label>

    <fieldset class="field">
      <legend class="label">Channel</legend>
      <div class="segments" role="radiogroup">
        <label
          v-for="id in CHANNEL_IDS"
          :key="id"
          :class="{ segment: true, active: form.channel === id }"
        >
          <input
            type="radio"
            name="channel"
            :value="id"
            :checked="form.channel === id"
            @change="selectChannel(id)"
          />
          {{ CHANNEL_DEFAULTS[id].label }}
        </label>
      </div>
      <small class="hint">{{ channelHint }}</small>
    </fieldset>

    <label class="field">
      <span class="label"
        >Volume <span class="value">{{ form.volume }}</span></span
      >
      <input v-model.number="form.volume" type="range" min="0" max="100" class="range" />
    </label>

    <div class="row">
      <label class="field">
        <span class="label">Start</span>
        <input
          v-model="form.start"
          type="text"
          inputmode="numeric"
          placeholder="0:00"
          :class="{ invalid: errors.start }"
          data-sound-start
        />
      </label>
      <label class="field">
        <span class="label">End</span>
        <input
          v-model="form.end"
          type="text"
          inputmode="numeric"
          placeholder="end of video"
          :class="{ invalid: errors.end }"
          data-sound-end
        />
      </label>
      <label class="field check">
        <input v-model="form.loop" type="checkbox" data-sound-loop />
        <span>Loop</span>
      </label>
    </div>
    <p v-if="errors.start || errors.end" class="error">{{ errors.start || errors.end }}</p>

    <div class="row">
      <label class="field">
        <span class="label">Fade in (s)</span>
        <input v-model.number="form.fadeIn" type="number" min="0" max="60" step="0.5" />
      </label>
      <label class="field">
        <span class="label">Fade out (s)</span>
        <input v-model.number="form.fadeOut" type="number" min="0" max="60" step="0.5" />
      </label>
      <label class="field">
        <span class="label">Hotkey</span>
        <input
          :value="form.hotkey.toUpperCase()"
          type="text"
          maxlength="1"
          placeholder="none"
          class="hotkey"
          data-sound-hotkey
          @keydown="captureHotkey"
          @input="$event.target.value = form.hotkey.toUpperCase()"
        />
      </label>
    </div>
    <small v-if="hotkeyOwner" class="hint">
      {{ form.hotkey.toUpperCase() }} is used by "{{ hotkeyOwner.title }}"; saving moves it here.
    </small>
    <small v-else class="hint">A letter or digit that plays this sound. Backspace clears it.</small>

    <template #footer>
      <button type="button" class="muted text" @click="dialog.close()">Cancel</button>
      <button type="submit" class="accent text" data-sound-save>
        {{ isAdding ? "Add sound" : "Save" }}
      </button>
    </template>
  </BaseDialog>
</template>

<style scoped>
.preview {
  align-items: flex-end;
  display: flex;
  gap: var(--spacing-lg);

  .link {
    color: var(--color-accent-strong);
  }

  .thumbnail {
    aspect-ratio: 16 / 9;
    border-radius: var(--radius-md);
    object-fit: cover;
    width: 160px;
  }
}

.field {
  border: none;
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--spacing-sm);
  min-width: 0;

  &.check {
    align-items: center;
    flex: 0 0 auto;
    flex-direction: row;
    gap: var(--spacing-md);
    padding-top: 1.4rem;

    input {
      accent-color: var(--color-accent-strong);
      height: 1.25rem;
      width: 1.25rem;
    }
  }
}

.label {
  color: var(--color-text-light);
  font-weight: bold;

  .value {
    color: var(--color-text);
    float: right;
  }
}

.row {
  display: flex;
  gap: var(--spacing-lg);
}

.segments {
  display: flex;
  gap: var(--spacing-sm);

  .segment {
    align-items: center;
    border: 2px solid var(--color-border);
    border-radius: var(--radius-full);
    cursor: pointer;
    display: flex;
    flex: 1;
    height: 2.5rem;
    justify-content: center;

    &.active {
      background: var(--color-accent);
      border-color: var(--color-accent-strong);
    }

    &:focus-within {
      outline: 3px solid var(--color-accent);
    }

    input {
      opacity: 0;
      position: absolute;
      pointer-events: none;
    }
  }
}

.range {
  accent-color: var(--color-accent-strong);
  border: none;
  outline: none;
  padding: 0;
}

.hotkey {
  text-align: center;
  text-transform: uppercase;
}

.invalid {
  border-color: var(--color-negative-strong);
}

.hint {
  color: var(--color-text-light);
}

.error {
  background: var(--color-negative);
  border-radius: var(--radius-md);
  padding: var(--spacing-sm) var(--spacing-md);
}
</style>

<script setup>
import { computed, nextTick, reactive, useTemplateRef, watch } from "vue";

import { addSound, activeSounds, findSound, mixer, updateSound } from "../core/store.js";
import { CHANNEL_DEFAULTS, CHANNEL_IDS, createSound } from "../core/model.js";
import { normalizeHotkey, RESERVED_KEYS } from "../core/edit.js";
import { formatTime, parseTime } from "../core/time.js";
import { closeEditor, notify, ui } from "../ui.js";
import BaseDialog from "./BaseDialog.vue";

const dialog = useTemplateRef("dialog");
const titleInput = useTemplateRef("titleInput");

const form = reactive({
  title: "",
  channel: "music",
  volume: 100,
  loop: true,
  fadeIn: 0,
  fadeOut: 0,
  start: "",
  end: "",
  hotkey: "",
  source: null,
  thumbnail: undefined,
});

const isAdding = computed(() => ui.editor?.mode === "add");
const editingId = computed(() => (ui.editor?.mode === "edit" ? ui.editor.soundId : null));

const thumbnailUrl = computed(
  () =>
    form.thumbnail ?? (form.source ? `https://i.ytimg.com/vi/${form.source.id}/mqdefault.jpg` : ""),
);
const watchUrl = computed(() =>
  form.source ? `https://www.youtube.com/watch?v=${form.source.id}` : "#",
);

const channelHint = computed(
  () =>
    ({
      music: "Only one music track plays at a time; starting another crossfades.",
      ambience: "Ambience layers play together.",
      effects: "Effects play over everything; pressing again restarts them.",
    })[form.channel],
);

const errors = computed(() => {
  const start = parseTime(form.start);
  const end = parseTime(form.end);
  return {
    start: start === null ? "Start time is not readable. Use 1:30 or 90." : "",
    end:
      end === null
        ? "End time is not readable. Use 1:30 or 90."
        : end !== undefined && end <= (start ?? 0)
          ? "End must come after start."
          : "",
  };
});

const hotkeyOwner = computed(() => {
  if (!form.hotkey) return null;
  return activeSounds().find((s) => s.id !== editingId.value && s.hotkey === form.hotkey) ?? null;
});

watch(
  () => ui.editor,
  async (editor) => {
    if (!editor) {
      dialog.value?.close();
      return;
    }
    const sound =
      editor.mode === "edit"
        ? findSound(editor.soundId)
        : createSound({ boardId: "", ...editor.draft });
    if (!sound) return closeEditor();
    Object.assign(form, {
      title: sound.title,
      channel: sound.channel,
      volume: sound.volume,
      loop: sound.loop,
      fadeIn: sound.fadeIn,
      fadeOut: sound.fadeOut,
      start: formatTime(sound.source.start),
      end: formatTime(sound.source.end),
      hotkey: sound.hotkey ?? "",
      source: sound.source,
      thumbnail: sound.thumbnail,
    });
    await nextTick();
    dialog.value.open();
    titleInput.value?.focus();
    titleInput.value?.select();
  },
);

function selectChannel(id) {
  if (form.channel === id) return;
  const { loop, fadeIn, fadeOut } = CHANNEL_DEFAULTS[id];
  Object.assign(form, { channel: id, loop, fadeIn, fadeOut });
}

/** @param {KeyboardEvent} event */
function captureHotkey(event) {
  if (event.key === "Tab" || event.key === "Escape" || event.key === "Enter") return;
  event.preventDefault();
  if (event.key === "Backspace" || event.key === "Delete") {
    form.hotkey = "";
    return;
  }
  const key = normalizeHotkey(event.key);
  if (key && !RESERVED_KEYS.has(key)) form.hotkey = key;
}

const seconds = (value) => Math.max(0, Math.min(60, Number(value) || 0));

function save() {
  if (errors.value.start || errors.value.end) return;
  const start = parseTime(form.start);
  const end = parseTime(form.end);
  const source = { provider: form.source.provider, id: form.source.id };
  if (start) source.start = start;
  if (end !== undefined) source.end = end;

  const fields = {
    title: form.title.trim() || "Untitled",
    channel: form.channel,
    volume: form.volume,
    loop: form.loop,
    fadeIn: seconds(form.fadeIn),
    fadeOut: seconds(form.fadeOut),
    hotkey: form.hotkey || undefined,
    source,
  };

  if (hotkeyOwner.value) updateSound(hotkeyOwner.value.id, { hotkey: undefined });

  if (isAdding.value) {
    addSound({ ...fields, thumbnail: form.thumbnail });
    notify(`Added "${fields.title}"`);
  } else {
    const sound = findSound(editingId.value);
    // Moving to another channel changes the mixing rules, so stop it first.
    if (mixer.isActive(sound.id) && sound.channel !== fields.channel) mixer.stop(sound.id);
    // Edit the source in place: a playing YouTube player reads its end time live.
    for (const key of ["start", "end"]) {
      if (source[key] === undefined) delete sound.source[key];
      else sound.source[key] = source[key];
    }
    updateSound(sound.id, { ...fields, source: sound.source });
  }
  dialog.value.close();
}
</script>
