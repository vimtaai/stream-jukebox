import { describe, expect, it } from "vitest";
import { STATE_KEY, loadState, migrateLegacy, saveState } from "./migrate.js";
import { SCHEMA_VERSION } from "./model.js";

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
    data,
  };
}

const legacyTracks = {
  t1: {
    id: "t1",
    videoId: "aaaaaaaaaaa",
    title: "Tavern",
    thumbnail: "x.jpg",
    collectionId: "default",
  },
  t2: { id: "t2", videoId: "bbbbbbbbbbb", title: "Rain", collectionId: "c2" },
  t3: { id: "t3", videoId: "ccccccccccc", title: "Orphan" },
  bad: { id: "bad" },
};
const legacyCollections = {
  collections: {
    default: { id: "default", name: "Default" },
    c2: { id: "c2", name: "Forest" },
  },
  activeId: "c2",
};

describe("migrateLegacy", () => {
  it("turns collections into boards and tracks into music sounds", () => {
    const state = migrateLegacy(legacyTracks, legacyCollections);
    expect(state.version).toBe(SCHEMA_VERSION);
    expect(state.boards).toEqual([
      { id: "default", name: "Default" },
      { id: "c2", name: "Forest" },
    ]);
    expect(state.activeBoardId).toBe("c2");
    expect(state.sounds.map((s) => [s.id, s.boardId, s.source.id, s.title])).toEqual([
      ["t1", "default", "aaaaaaaaaaa", "Tavern"],
      ["t2", "c2", "bbbbbbbbbbb", "Rain"],
      ["t3", "default", "ccccccccccc", "Orphan"],
    ]);
    expect(state.sounds[0]).toMatchObject({
      channel: "music",
      loop: true,
      volume: 100,
      thumbnail: "x.jpg",
      source: { provider: "youtube" },
    });
  });

  it("handles tracks saved before collections existed", () => {
    const state = migrateLegacy({ t1: legacyTracks.t1 }, null);
    expect(state.boards).toEqual([{ id: "default", name: "Default" }]);
    expect(state.sounds[0].boardId).toBe("default");
  });
});

describe("loadState", () => {
  it("starts fresh when nothing is saved", () => {
    const { state, migrated } = loadState(memoryStorage());
    expect(migrated).toBe(false);
    expect(state.boards).toHaveLength(1);
    expect(state.sounds).toEqual([]);
  });

  it("migrates the experiment's keys and leaves them as a backup", () => {
    const storage = memoryStorage({
      jukebox_tracks: JSON.stringify(legacyTracks),
      jukebox_collections: JSON.stringify(legacyCollections),
    });
    const { state, migrated } = loadState(storage);
    expect(migrated).toBe(true);
    expect(state.sounds).toHaveLength(3);
    expect(storage.data.has("jukebox_tracks")).toBe(true);
  });

  it("prefers the new key and round-trips through saveState", () => {
    const storage = memoryStorage({ jukebox_tracks: JSON.stringify(legacyTracks) });
    const first = loadState(storage).state;
    first.masterVolume = 42;
    saveState(storage, first);
    const { state, migrated } = loadState(storage);
    expect(migrated).toBe(false);
    expect(state).toEqual(first);
  });

  it("fills in missing fields and fixes a dangling active board", () => {
    const storage = memoryStorage({
      [STATE_KEY]: JSON.stringify({
        version: 1,
        boards: [{ id: "b1", name: "One" }],
        activeBoardId: "gone",
        sounds: [],
        channels: { music: { volume: 10 } },
      }),
    });
    const { state } = loadState(storage);
    expect(state.activeBoardId).toBe("b1");
    expect(state.channels.music).toEqual({ volume: 10, muted: false });
    expect(state.channels.ambience.volume).toBe(60);
    expect(state.settings).toEqual({ mode: "play" });
    expect(state.scenes).toEqual([]);
  });

  it("moves sounds from the removed Effects channel to Ambience", () => {
    const storage = memoryStorage({
      [STATE_KEY]: JSON.stringify({
        version: 1,
        boards: [{ id: "b1", name: "One" }],
        activeBoardId: "b1",
        sounds: [
          { id: "e1", boardId: "b1", channel: "effects", source: { provider: "youtube", id: "x" } },
          { id: "m1", boardId: "b1", channel: "music", source: { provider: "youtube", id: "y" } },
        ],
        channels: { effects: { volume: 10, muted: false } },
        settings: { layout: "grid" },
      }),
    });
    const { state } = loadState(storage);
    expect(state.sounds.map((s) => s.channel)).toEqual(["ambience", "music"]);
    expect(Object.keys(state.channels)).toEqual(["music", "ambience"]);
  });

  it("ignores corrupt JSON", () => {
    const { state } = loadState(memoryStorage({ [STATE_KEY]: "{nope" }));
    expect(state.boards).toHaveLength(1);
  });
});
