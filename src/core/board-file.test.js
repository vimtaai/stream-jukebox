import { describe, expect, it } from "vitest";
import { createDefaultState, createSound } from "./model.js";
import {
  BOARD_FILE_FORMAT,
  boardFileName,
  exportBoard,
  importBoard,
  parseBoardFile,
} from "./board-file.js";

function stateWithBoard() {
  const state = createDefaultState();
  const boardId = state.boards[0].id;
  state.boards[0].name = "Tavern";
  state.sounds.push(
    createSound({
      boardId,
      source: { provider: "youtube", id: "dQw4w9WgXcQ", start: 10, end: 70 },
      title: "Lute",
      channel: "music",
      hotkey: "l",
    }),
    createSound({
      boardId,
      source: { provider: "youtube", id: "aaaaaaaaaaa" },
      title: "Fire",
      channel: "ambience",
      volume: 40,
    }),
  );
  return { state, boardId };
}

describe("board files", () => {
  it("round-trips a board into a new board with new ids", () => {
    const { state, boardId } = stateWithBoard();
    const file = JSON.parse(JSON.stringify(exportBoard(state, boardId)));
    expect(file.format).toBe(BOARD_FILE_FORMAT);
    expect(file.sounds[0]).not.toHaveProperty("id");
    expect(file.sounds[0]).not.toHaveProperty("boardId");

    const board = importBoard(state, parseBoardFile(file));
    expect(board.name).toBe("Tavern (2)");
    expect(state.activeBoardId).toBe(board.id);
    const imported = state.sounds.filter((s) => s.boardId === board.id);
    expect(imported.map((s) => s.title)).toEqual(["Lute", "Fire"]);
    expect(imported[0].source).toEqual({
      provider: "youtube",
      id: "dQw4w9WgXcQ",
      start: 10,
      end: 70,
    });
    expect(imported[0].hotkey).toBe("l");
    expect(imported[1].volume).toBe(40);
    const originalIds = state.sounds.filter((s) => s.boardId === boardId).map((s) => s.id);
    expect(originalIds).not.toContain(imported[0].id);
  });

  it("rejects files that are not boards", () => {
    expect(() => parseBoardFile(null)).toThrow(/not a jukebox board/);
    expect(() => parseBoardFile({ sounds: [] })).toThrow(/not a jukebox board/);
    expect(() => parseBoardFile({ format: BOARD_FILE_FORMAT, version: 99 })).toThrow(/newer/);
  });

  it("skips broken sounds and repairs bad values", () => {
    const parsed = parseBoardFile({
      format: BOARD_FILE_FORMAT,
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
    expect(boardFileName("Curse of Strahd: Barovia!")).toBe("curse-of-strahd-barovia.jukebox.json");
    expect(boardFileName("")).toBe("board.jukebox.json");
  });
});
