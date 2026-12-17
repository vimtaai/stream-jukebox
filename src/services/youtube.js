import { ref } from "vue";
import { parseYouTubeUrl } from "../providers/youtube.js";

const api = ref(null);

export async function getYouTubeApi() {
  if (api.value !== null) {
    return api.value;
  }

  api.value = new Promise((resolve) => {
    const apiScriptTag = document.createElement("script");
    apiScriptTag.src = "https://www.youtube.com/iframe_api";
    document.body.append(apiScriptTag);
    window.onYouTubeIframeAPIReady = () => {
      resolve(window.YT);
    };
  });

  return api.value;
}

export function extractVideoId(rawUrl) {
  return parseYouTubeUrl(rawUrl)?.id ?? null;
}

export async function fetchVideoMetadata(videoUrl) {
  const videoId = extractVideoId(videoUrl);
  const encodedUrl = encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`);
  const embedUrl = `https://www.youtube.com/embed/${videoId}?feature=oembed`;
  const metadataUrl = `https://youtube.com/oembed?url=${encodedUrl}&format=json`;

  try {
    const response = await fetch(metadataUrl);
    const data = await response.json();

    return {
      id: crypto.randomUUID(),
      videoId,
      url: videoUrl,
      embedUrl,
      title: data.title,
      thumbnail: data.thumbnail_url,
    };
  } catch (error) {
    console.error("Failed to fetch video metadata:", error);
    return {
      id: crypto.randomUUID(),
      videoId,
      url: videoUrl,
      embedUrl,
    };
  }
}
