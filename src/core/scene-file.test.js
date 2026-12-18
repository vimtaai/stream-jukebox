import { describe, expect, it } from "vitest";
import { createDefaultState, createSound } from "./model.js";
import {
  SCENE_FILE_FORMAT,
  sceneFileName,
  exportScene,
  importScene,
  parseSceneFile,
} from "./scene-file.js";

function stateWithScene() {
  const state = createDefaultState();
  const sceneId = state.scenes[0].id;
  state.scenes[0].name = "Tavern";
  state.sounds.push(
    createSound({
      sceneId,
      source: { provider: "youtube", id: "dQw4w9WgXcQ", start: 10, end: 70 },
      title: "Lute",
      channel: "music",
    }),
    createSound({
      sceneId,
      source: { provider: "youtube", id: "aaaaaaaaaaa" },
      title: "Fire",
      channel: "ambience",
      volume: 40,
    }),
  );
  return { state, sceneId };
}

describe("scene files", () => {
  it("round-trips a scene into a new scene with new ids", () => {
    const { state, sceneId } = stateWithScene();
    const file = JSON.parse(JSON.stringify(exportScene(state, sceneId)));
    expect(file.format).toBe(SCENE_FILE_FORMAT);
    expect(file.sounds[0]).not.toHaveProperty("id");
    expect(file.sounds[0]).not.toHaveProperty("sceneId");

    const scene = importScene(state, parseSceneFile(file));
    expect(scene.name).toBe("Tavern (2)");
    expect(state.activeSceneId).toBe(scene.id);
    const imported = state.sounds.filter((s) => s.sceneId === scene.id);
    expect(imported.map((s) => s.title)).toEqual(["Lute", "Fire"]);
    expect(imported[0].source).toEqual({
      provider: "youtube",
      id: "dQw4w9WgXcQ",
      start: 10,
      end: 70,
    });
    expect(imported[1].volume).toBe(40);
    const originalIds = state.sounds.filter((s) => s.sceneId === sceneId).map((s) => s.id);
    expect(originalIds).not.toContain(imported[0].id);
  });

  it("rejects files that are not scenes", () => {
    expect(() => parseSceneFile(null)).toThrow(/not a jukebox scene/);
    expect(parseSceneFile({ format: "stream-jukebox/board", version: 1, name: "Old" }).name).toBe(
      "Old",
    );
    expect(() => parseSceneFile({ sounds: [] })).toThrow(/not a jukebox scene/);
    expect(() => parseSceneFile({ format: SCENE_FILE_FORMAT, version: 99 })).toThrow(/newer/);
  });

  it("skips broken sounds and repairs bad values", () => {
    const parsed = parseSceneFile({
      format: SCENE_FILE_FORMAT,
      version: 1,
      name: "  ",
      sounds: [
        { title: "no source" },
        {
          source: { provider: "youtube", id: "x", start: 30, end: 10 },
          channel: "nope",
          volume: 500,
          fadeIn: -3,
          loop: "yes",
          hotkey: "[",
        },
      ],
    });
    expect(parsed.name).toBe("Imported");
    expect(parsed.skipped).toBe(1);
    expect(parsed.sounds).toHaveLength(1);
    const [sound] = parsed.sounds;
    expect(sound.channel).toBe("music");
    expect(sound.volume).toBe(100);
    expect(sound.fadeIn).toBe(0);
    expect(sound.loop).toBe(true);
    expect(sound.source).toEqual({ provider: "youtube", id: "x", start: 30 });
    expect(sound).not.toHaveProperty("hotkey");
  });

  it("makes safe file names", () => {
    expect(sceneFileName("Curse of Strahd: Barovia!")).toBe("curse-of-strahd-barovia.jukebox.json");
    expect(sceneFileName("")).toBe("scene.jukebox.json");
  });
});
