<template>
  <div :class="['layout', state.settings.mode]">
    <TopBar class="top" />
    <SceneBar class="scenes" />
    <main class="content">
      <PlayView v-if="state.settings.mode === 'play'" />
      <EditView v-else />
    </main>
    <PlayerDock class="dock" />
    <QuickPlay />
    <ShortcutsDialog />
    <AppToast />
  </div>
</template>

<style scoped>
.layout {
  display: grid;
  grid-template-rows: auto auto minmax(0, 1fr) auto;
  height: var(--app-height, 100dvh);
  margin: 0 auto;
  max-width: 1600px;
}

.content {
  min-height: 0;
  overflow-y: auto;
}
</style>

<script setup>
import { onMounted } from "vue";

import { state, addSoundFromLink } from "./core/store.js";
import { useShortcuts } from "./shortcuts.js";

import AppToast from "./components/AppToast.vue";
import PlayerDock from "./components/PlayerDock.vue";
import QuickPlay from "./components/QuickPlay.vue";
import SceneBar from "./components/SceneBar.vue";
import ShortcutsDialog from "./components/ShortcutsDialog.vue";
import TopBar from "./components/TopBar.vue";
import EditView from "./views/EditView.vue";
import PlayView from "./views/PlayView.vue";

useShortcuts();
onMounted(importFromUrlParams);

/** Imports tracks from a share link (?yt=<id>&t=<title>) into the active board. */
async function importFromUrlParams() {
  const params = new URLSearchParams(window.location.search);
  const videoIds = params.getAll("yt");
  const titles = params.getAll("t");
  if (videoIds.length === 0) return;

  for (const [index, videoId] of videoIds.entries()) {
    const title = titles[index];
    const existing = state.sounds.find(
      (s) =>
        s.boardId === state.activeBoardId &&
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
