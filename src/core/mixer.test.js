import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMixer } from "./mixer.js";
import { createDefaultState, createSound } from "./model.js";

function fakeProvider() {
  const players = {};
  return {
    players,
    provider: {
      id: "fake",
      parse: () => null,
      fetchMetadata: async () => ({}),
      createPlayer: async (source, container, events) => {
        const player = {
          events,
          playing: false,
          volume: null,
          volumes: [],
          seeks: [],
          destroyed: false,
          play: vi.fn(() => (player.playing = true)),
          pause: vi.fn(() => (player.playing = false)),
          seek: (s) => player.seeks.push(s),
          setVolume: (v) => {
            player.volume = v;
            player.volumes.push(v);
          },
          destroy: () => (player.destroyed = true),
        };
        players[source.id] = player;
        return player;
      },
    },
  };
}

function setup() {
  const state = createDefaultState();
  const board = state.boards[0].id;
  const add = (id, channel, extra = {}) => {
    const sound = createSound({
      boardId: board,
      source: { provider: "fake", id },
      channel,
      ...extra,
    });
    sound.id = id;
    state.sounds.push(sound);
    return sound;
  };
  const { provider, players } = fakeProvider();
  const mixer = createMixer({
    state,
    providers: { fake: provider },
    createContainer: () => ({}),
    removeContainer: () => {},
  });
  return { state, add, mixer, players };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("mixer", () => {
  it("fades a sound in to its effective volume", async () => {
    const { add, mixer, players, state } = setup();
    add("m1", "music", { volume: 50, fadeIn: 2 }); // sound volume is ignored
    state.channels.music.volume = 80;
    await mixer.play("m1");
    expect(players.m1.playing).toBe(true);
    expect(players.m1.volume).toBe(0);
    vi.advanceTimersByTime(1000);
    expect(players.m1.volume).toBe(40);
    vi.advanceTimersByTime(1000);
    expect(players.m1.volume).toBe(80); // channel volume only
    expect(mixer.voices.m1.status).toBe("playing");
  });

  it("crossfades music: a new track fades the old one out", async () => {
    const { add, mixer, players } = setup();
    add("m1", "music", { fadeIn: 0, fadeOut: 2 });
    add("m2", "music", { fadeIn: 2 });
    await mixer.play("m1");
    await mixer.play("m2");
    expect(mixer.voices.m1.status).toBe("stopping");
    vi.advanceTimersByTime(1000);
    expect(players.m1.volume).toBe(40);
    expect(players.m2.volume).toBe(40);
    vi.advanceTimersByTime(1100);
    expect(players.m1.destroyed).toBe(true);
    expect(mixer.voices.m1).toBeUndefined();
    expect(players.m2.volume).toBe(80);
  });

  it("layers ambience with music", async () => {
    const { add, mixer, players } = setup();
    add("m1", "music", { fadeIn: 0 });
    add("a1", "ambience", { fadeIn: 0 });
    add("a2", "ambience", { fadeIn: 0, volume: 50 });
    await Promise.all([mixer.play("m1"), mixer.play("a1"), mixer.play("a2")]);
    expect(Object.keys(mixer.voices).sort()).toEqual(["a1", "a2", "m1"]);
    expect([players.m1.volume, players.a1.volume, players.a2.volume]).toEqual([80, 60, 60]);
  });

  it("applies channel volume and mute changes on refresh", async () => {
    const { add, mixer, players, state } = setup();
    add("a1", "ambience", { fadeIn: 0 });
    await mixer.play("a1");
    state.channels.ambience.volume = 30;
    mixer.refreshVolumes();
    expect(players.a1.volume).toBe(30);
    state.channels.ambience.muted = true;
    mixer.refreshVolumes();
    expect(players.a1.volume).toBe(0);
  });

  it("loops a looping sound and drops a one-shot when it ends", async () => {
    const { add, mixer, players } = setup();
    add("a1", "ambience", { fadeIn: 0, source: { provider: "fake", id: "a1", start: 7 } });
    add("a2", "ambience", { loop: false });
    await mixer.play("a1");
    await mixer.play("a2");
    players.a1.events.onEnded();
    expect(players.a1.seeks).toEqual([7]);
    expect(players.a1.play).toHaveBeenCalledTimes(2);
    players.a2.events.onEnded();
    expect(players.a2.destroyed).toBe(true);
    expect(mixer.voices.a2).toBeUndefined();
  });

  it("toggle stops a playing sound and resumes one that is fading out", async () => {
    const { add, mixer, players } = setup();
    add("a1", "ambience", { fadeIn: 0, fadeOut: 2 });
    await mixer.toggle("a1");
    mixer.toggle("a1");
    expect(mixer.voices.a1.status).toBe("stopping");
    vi.advanceTimersByTime(1000);
    await mixer.toggle("a1");
    expect(mixer.voices.a1.status).toBe("playing");
    vi.advanceTimersByTime(5000);
    expect(players.a1.destroyed).toBe(false);
  });

  it("publishes fades while they run", async () => {
    const { add, mixer } = setup();
    add("a1", "ambience", { fadeIn: 2, fadeOut: 1 });
    await mixer.play("a1");
    expect(mixer.voices.a1.fade).toMatchObject({ direction: "in", duration: 2000 });
    vi.advanceTimersByTime(2100);
    expect(mixer.voices.a1.fade).toBeUndefined();
    mixer.stop("a1");
    expect(mixer.voices.a1.fade).toMatchObject({ direction: "out", duration: 1000 });
  });

  it("stops one channel and leaves the other playing", async () => {
    const { add, mixer } = setup();
    add("m1", "music", { fadeIn: 0 });
    add("a1", "ambience", { fadeIn: 0 });
    await mixer.play("m1");
    await mixer.play("a1");
    mixer.stopChannel("ambience");
    expect(mixer.voices.a1.status).toBe("stopping");
    expect(mixer.voices.m1.status).toBe("playing");
  });

  it("reports a sound that cannot start", async () => {
    const { state } = setup();
    const sound = createSound({ boardId: "b", source: { provider: "fake", id: "x" } });
    state.sounds.push(sound);
    const onFailed = vi.fn();
    const failing = createMixer({
      state,
      providers: { fake: { createPlayer: () => Promise.reject(new Error("blocked")) } },
      createContainer: () => ({}),
      removeContainer: () => {},
      onFailed,
    });
    await failing.play(sound.id);
    expect(onFailed).toHaveBeenCalledWith(sound.id, expect.any(Error));
    expect(failing.voices[sound.id]).toBeUndefined();
  });

  it("cleans up a sound stopped while it was loading", async () => {
    const { add, mixer, players } = setup();
    add("a1", "ambience");
    const pending = mixer.play("a1");
    mixer.stop("a1");
    await pending;
    expect(players.a1).toBeUndefined();
    expect(mixer.voices.a1).toBeUndefined();
  });

  it("destroys a player that finishes loading after a stop", async () => {
    const { add, mixer, state } = setup();
    add("a1", "ambience");
    let finishLoading;
    const player = { play: vi.fn(), setVolume: vi.fn(), destroy: vi.fn() };
    const slowProvider = {
      createPlayer: () => new Promise((resolve) => (finishLoading = () => resolve(player))),
    };
    const slowMixer = createMixer({
      state,
      providers: { fake: slowProvider },
      createContainer: () => ({}),
      removeContainer: () => {},
    });
    const pending = slowMixer.play("a1");
    await vi.waitFor(() => expect(finishLoading).toBeTypeOf("function"));
    slowMixer.stop("a1");
    finishLoading();
    await pending;
    expect(player.destroy).toHaveBeenCalled();
    expect(player.play).not.toHaveBeenCalled();
    expect(slowMixer.voices.a1).toBeUndefined();
    expect(mixer.voices.a1).toBeUndefined();
  });

  it("prunes voices of deleted sounds", async () => {
    const { add, mixer, players, state } = setup();
    add("a1", "ambience", { fadeIn: 0 });
    await mixer.play("a1");
    state.sounds = [];
    mixer.prune();
    expect(players.a1.destroyed).toBe(true);
  });
});
