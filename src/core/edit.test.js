import { describe, expect, it } from "vitest";
import { createDefaultState, createSound } from "./model.js";
import {
  moveBoard,
  moveSound,
  normalizeHotkey,
  removeBoard,
  removeSound,
  resolveHotkeys,
} from "./edit.js";

function setup() {
  const state = createDefaultState();
  const a = state.boards[0].id;
  state.boards.push({ id: "b", name: "B" }, { id: "c", name: "C" });
  const add = (id, boardId, extra = {}) => {
    const sound = createSound({ boardId, source: { provider: "youtube", id }, ...extra });
    sound.id = id;
    state.sounds.push(sound);
    return sound;
  };
  // Interleave boards so moves must keep other boards' sounds in place.
  add("a1", a);
  add("b1", "b");
  add("a2", a);
  add("a3", a);
  add("b2", "b");
  return { state, a };
}

const ids = (state) => state.sounds.map((s) => s.id);

describe("moveSound", () => {
  it("reorders within a board and leaves other boards in place", () => {
    const { state } = setup();
    expect(moveSound(state, "a3", 0)).toBe(true);
    expect(ids(state)).toEqual(["a3", "b1", "a1", "a2", "b2"]);
    expect(moveSound(state, "a3", 5)).toBe(true);
    expect(ids(state)).toEqual(["a1", "b1", "a2", "a3", "b2"]);
  });

  it("does nothing when the position does not change", () => {
    const { state } = setup();
    expect(moveSound(state, "a1", 0)).toBe(false);
    expect(moveSound(state, "missing", 1)).toBe(false);
  });
});

describe("moveBoard", () => {
  it("reorders boards", () => {
    const { state, a } = setup();
    expect(moveBoard(state, "c", 0)).toBe(true);
    expect(state.boards.map((b) => b.id)).toEqual(["c", a, "b"]);
  });
});

describe("removeSound", () => {
  it("removes and restores at the same place", () => {
    const { state } = setup();
    const restore = removeSound(state, "a2");
    expect(ids(state)).toEqual(["a1", "b1", "a3", "b2"]);
    restore();
    expect(ids(state)).toEqual(["a1", "b1", "a2", "a3", "b2"]);
    restore(); // twice is harmless
    expect(ids(state)).toHaveLength(5);
  });
});

describe("removeBoard", () => {
  it("removes a board with its sounds and restores everything", () => {
    const { state, a } = setup();
    state.scenes = [
      { id: "sb", boardId: "b", name: "B scene", sounds: [] },
      { id: "sa", boardId: a, name: "A scene", sounds: [] },
    ];
    state.activeBoardId = "b";
    const restore = removeBoard(state, "b");
    expect(state.boards.map((b) => b.id)).toEqual([a, "c"]);
    expect(ids(state)).toEqual(["a1", "a2", "a3"]);
    expect(state.scenes.map((s) => s.id)).toEqual(["sa"]);
    expect(state.activeBoardId).toBe(a);
    restore();
    expect(state.boards.map((b) => b.id)).toEqual([a, "b", "c"]);
    expect(ids(state)).toEqual(["a1", "b1", "a2", "a3", "b2"]);
    expect(state.scenes.map((s) => s.id)).toEqual(["sb", "sa"]);
    expect(state.activeBoardId).toBe("b");
  });

  it("keeps the last board", () => {
    const state = createDefaultState();
    expect(removeBoard(state, state.boards[0].id)).toBeNull();
    expect(state.boards).toHaveLength(1);
  });
});

describe("hotkeys", () => {
  it("normalizes to one letter or digit", () => {
    expect(normalizeHotkey("T")).toBe("t");
    expect(normalizeHotkey("7")).toBe("7");
    expect(normalizeHotkey("[")).toBeUndefined();
    expect(normalizeHotkey("ab")).toBeUndefined();
    expect(normalizeHotkey(undefined)).toBeUndefined();
  });

  it("gives own keys first, then each channel's keyboard row by position", () => {
    const sounds = [
      { id: "m1", channel: "music" },
      { id: "a1", channel: "ambience", hotkey: "t" },
      { id: "m2", channel: "music", hotkey: "1" },
      { id: "a2", channel: "ambience" },
      { id: "m3", channel: "music" },
      { id: "a3", channel: "ambience", hotkey: "t" }, // duplicate: first one wins
      { id: "a4", channel: "ambience" },
    ];
    const keys = resolveHotkeys(/** @type {any} */ (sounds));
    expect(keys.get("t")).toBe("a1");
    expect(keys.get("1")).toBe("m2");
    expect(keys.get("2")).toBe("m1"); // 1 is claimed, so the next digit
    expect(keys.get("3")).toBe("m3");
    expect(keys.get("q")).toBe("a2");
    expect(keys.get("w")).toBe("a4");
    expect([...keys.values()]).not.toContain("a3");
  });
});
