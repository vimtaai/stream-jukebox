<template>
  <div class="layout">
    <BoardTabs class="tabs" />
    <section class="menu">
      <AddTrack />
      <BoardActions />
    </section>
    <main class="content">
      <SoundList />
    </main>
    <aside class="side">
      <ChannelStrip />
      <NowPlaying />
    </aside>
    <SoundDialog />
    <ShortcutsDialog />
    <AppToast />
  </div>
</template>

<style scoped>
.layout {
  display: grid;
  height: var(--app-height, 100dvh);
  margin: 0 auto;
  max-width: 800px;
  grid-template-areas:
    "tabs"
    "menu"
    "content"
    "side";
  grid-template-rows: auto auto 1fr minmax(0, 40%);
}

.tabs {
  grid-area: tabs;
}

.content {
  grid-area: content;
  min-height: 0;
  overflow-y: auto;
}

.side {
  border-top: 3px solid var(--color-border);
  display: flex;
  flex-direction: column;
  gap: var(--spacing-xl);
  grid-area: side;
  min-height: 0;
  overflow-y: auto;
  padding: var(--spacing-lg);
}

.menu {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: var(--spacing-lg);
  grid-area: menu;
  justify-content: space-between;
  padding: var(--spacing-lg) var(--spacing-lg) 0;
}

@media (min-width: 960px) {
  .layout {
    grid-template-areas:
      "tabs side"
      "menu side"
      "content side";
    grid-template-columns: minmax(0, 1fr) minmax(320px, 420px);
    grid-template-rows: auto auto 1fr;
    max-width: 1280px;
  }

  .side {
    border-left: 3px solid var(--color-border);
    border-top: none;
  }
}
</style>

<script setup>
import { onMounted } from "vue";

import { state, addSoundFromLink } from "./core/store.js";
import { useShortcuts } from "./shortcuts.js";

import AddTrack from "./components/AddTrack.vue";
import AppToast from "./components/AppToast.vue";
import BoardActions from "./components/BoardActions.vue";
import BoardTabs from "./components/BoardTabs.vue";
import ChannelStrip from "./components/ChannelStrip.vue";
import NowPlaying from "./components/NowPlaying.vue";
import ShortcutsDialog from "./components/ShortcutsDialog.vue";
import SoundDialog from "./components/SoundDialog.vue";
import SoundList from "./components/SoundList.vue";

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
