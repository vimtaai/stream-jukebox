import { describe, expect, it } from "vitest";
import { captureSounds, isSceneActive, planScene } from "./scenes.js";

const sounds = /** @type {any[]} */ ([
  { id: "m1", volume: 70 },
  { id: "a1", volume: 40 },
  { id: "a2", volume: 90 },
]);

describe("scenes", () => {
  it("captures the playing sounds with their volumes", () => {
    expect(captureSounds(sounds, (id) => id !== "a2")).toEqual([
      { soundId: "m1", volume: 70 },
      { soundId: "a1", volume: 40 },
    ]);
  });

  it("starts what is missing, stops the rest and skips deleted sounds", () => {
    const scene = {
      id: "s",
      boardId: "b",
      name: "Night",
      sounds: [
        { soundId: "m1", volume: 50 },
        { soundId: "a2", volume: 30 },
        { soundId: "gone", volume: 10 },
      ],
    };
    const plan = planScene(scene, sounds, ["m1", "a1"]);
    expect(plan.start).toEqual(["a2"]);
    expect(plan.stop).toEqual(["a1"]);
    expect([...plan.volumes]).toEqual([
      ["m1", 50],
      ["a2", 30],
    ]);
  });

  it("knows when a scene is what is playing", () => {
    const scene = { id: "s", boardId: "b", name: "N", sounds: [{ soundId: "m1", volume: 1 }] };
    expect(isSceneActive(scene, ["m1"])).toBe(true);
    expect(isSceneActive(scene, ["m1", "a1"])).toBe(false);
  });
});
