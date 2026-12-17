<template>
  <div
    :class="{ overlay: true, hidden: !isOpened }"
    role="dialog"
    aria-modal="true"
    @keydown.esc.prevent="close"
  >
    <div class="backdrop" @click="close"></div>

    <div class="dialog" tabindex="-1" @keydown.esc.prevent="close">
      <header class="header">
        <strong class="title">Share</strong>
        <button class="muted close" aria-label="Close" @click="close">
          <img :src="CloseIcon" alt="Close" />
        </button>
      </header>

      <section class="info">
        <p>Copy the link or scan the QR code below to share the current page.</p>

        <img :src="currentQrCode" class="qrcode" alt="QR Code" />
      </section>

      <div class="share-row">
        <input
          ref="urlInput"
          class="url"
          readonly
          aria-label="Current page URL"
          :value="currentUrl"
          @focus="$event.target.select()"
        />

        <button
          :class="{ accent: !isCopied, positive: isCopied }"
          :title="isCopied ? 'Copied' : 'Copy link'"
          @click="copyLink"
        >
          <img v-if="!isCopied" :src="copyIcon" alt="Copy" />
          <img v-if="isCopied" :src="checkIcon" alt="Copied" />
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.overlay {
  align-items: center;
  display: flex;
  inset: 0;
  justify-content: center;
  opacity: 1;
  position: fixed;
  transition: opacity var(--transition-normal);
  z-index: 60;

  &.hidden {
    opacity: 0;
    pointer-events: none;
  }

  .backdrop {
    position: absolute;
    inset: 0;
    background: var(--color-background-overlay);
  }

  .dialog {
    background: var(--color-background-control);
    border-radius: var(--radius-xl);
    border: 2px solid var(--color-border);
    display: flex;
    flex-direction: column;
    gap: var(--spacing-lg);
    outline: none;
    position: absolute;
    inset: auto;
    width: 100%;
    max-width: 800px;

    .header {
      display: flex;
      align-items: center;
      font-size: 1.15rem;
      justify-content: space-between;
      border-bottom: solid 1px var(--color-border);
      padding: var(--spacing-sm) var(--spacing-lg);
    }

    .info {
      align-items: center;
      display: flex;
      flex-direction: column;
      flex-grow: 1;
      justify-content: center;
      font-weight: bold;
      padding: var(--spacing-lg);
    }

    .qrcode {
      margin: var(--spacing-lg) auto;
      width: 100%;
      max-width: 320px;
      padding: var(--spacing-xl);
      background: var(--color-background-control-strong);
      border: solid 1px var(--color-border);
      border-radius: var(--radius-md);
    }

    .share-row {
      align-items: center;
      display: flex;
      gap: var(--spacing-lg);
      padding: var(--spacing-lg);
    }
  }
}
</style>

<script setup>
import { ref, defineExpose, useTemplateRef, watch } from "vue";
import { toDataURL } from "qrcode";

import { state, activeSounds } from "../core/store.js";

import copyIcon from "../../assets/icons/copy.svg";
import checkIcon from "../../assets/icons/check.svg";
import CloseIcon from "../../assets/icons/close.svg";

const refs = {
  urlInput: useTemplateRef("urlInput"),
};
const isOpened = ref(false);
const isCopied = ref(false);
const currentUrl = ref("");
const currentQrCode = ref("");

watch(
  state,
  async () => {
    currentUrl.value = getShareUrl();
    currentQrCode.value = await getQrCode();
  },
  { deep: true, immediate: true },
);

async function open() {
  isOpened.value = true;
}

async function close() {
  isOpened.value = false;
}

async function copyLink() {
  try {
    await navigator.clipboard.writeText(currentUrl.value);
    isCopied.value = true;
    setTimeout(() => (isCopied.value = false), 2000);
  } catch {
    refs.urlInput.value.select();
  }
}

function getShareUrl() {
  const { origin, pathname } = window.location;
  const currentUrl = new URL(origin + pathname);

  for (const sound of activeSounds()) {
    if (sound.source.provider !== "youtube") continue;
    currentUrl.searchParams.append("yt", sound.source.id);
    currentUrl.searchParams.append("t", sound.title);
  }

  return currentUrl.toString();
}

function getQrCode() {
  return toDataURL(currentUrl.value, {
    width: 300,
    margin: 0,
    color: {
      dark: "#ffffffff",
      light: "#ffffff00",
    },
  });
}

defineExpose({ open, close });
</script>
