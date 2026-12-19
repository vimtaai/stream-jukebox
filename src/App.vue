<template>
  <div :class="['layout', state.settings.mode, { playing: isPlaying }]">
    <TopBar class="top" />
    <main class="content">
      <PlayView />
    </main>
    <EditPanel v-if="state.settings.mode === 'edit'" />
    <PlayerDock />
    <QuickPlay />
    <ShortcutsDialog />
    <AppToast />
  </div>
</template>

<style scoped>
.layout {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  height: var(--app-height, 100dvh);
  margin: 0 auto;
  max-width: 1600px;
}

.content {
  min-height: 0;
  overflow-y: auto;

  /* Room to scroll the last pads out from under the floating panels and players. */
  padding-bottom: var(--edit-panel-height, 0px);

  .playing & {
    padding-bottom: calc(var(--edit-panel-height, 0px) + 232px);
  }
}
</style>

<script setup>
import { computed, onMounted } from "vue";

import { state, addSoundFromLink, mixer } from "./core/store.js";
import { useShortcuts } from "./shortcuts.js";

import AppToast from "./components/AppToast.vue";
import EditPanel from "./components/EditPanel.vue";
import PlayerDock from "./components/PlayerDock.vue";
import QuickPlay from "./components/QuickPlay.vue";
import ShortcutsDialog from "./components/ShortcutsDialog.vue";
import TopBar from "./components/TopBar.vue";
import PlayView from "./views/PlayView.vue";

const isPlaying = computed(() =>
  Object.values(mixer.voices).some((voice) => voice.status !== "cued"),
);

useShortcuts();
onMounted(importFromUrlParams);

/** Imports tracks from a share link (?yt=<id>&t=<title>) into the active scene. */
async function importFromUrlParams() {
  const params = new URLSearchParams(window.location.search);
  const videoIds = params.getAll("yt");
  const titles = params.getAll("t");
  if (videoIds.length === 0) return;

  for (const [index, videoId] of videoIds.entries()) {
    const title = titles[index];
    const existing = state.sounds.find(
      (s) =>
        s.sceneId === state.activeSceneId &&
        s.source.provider === "youtube" &&
        s.source.id === videoId,
    );
    if (existing) {
      if (title) existing.title = title;
      continue;
    }
    await addSoundFromLink(`https://youtu.be/${videoId}`, { title });
  }

  const cleanUrl = new URL(window.location.href);
  cleanUrl.search = "";
  window.history.replaceState(null, "", cleanUrl.toString());
}
</script>
