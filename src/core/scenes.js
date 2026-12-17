/**
 * Scenes: saved mixes that start a set of sounds at set volumes and fade out
 * everything else. Pure functions; the store applies the plan to the mixer.
 */

/**
 * Builds the sound list of a scene from what is playing on a board.
 * @param {import("./model.js").Sound[]} boardSounds
 * @param {(soundId: string) => boolean} isActive
 * @returns {import("./model.js").Scene["sounds"]}
 */
export function captureSounds(boardSounds, isActive) {
  return boardSounds
    .filter((sound) => isActive(sound.id))
    .map((sound) => ({ soundId: sound.id, volume: sound.volume }));
}

/**
 * Works out what recalling a scene does.
 * @param {import("./model.js").Scene} scene
 * @param {import("./model.js").Sound[]} sounds All sounds.
 * @param {string[]} activeIds Sounds playing or loading now.
 * @returns {{ start: string[], stop: string[], volumes: Map<string, number> }}
 */
export function planScene(scene, sounds, activeIds) {
  const existing = new Set(sounds.map((s) => s.id));
  const wanted = scene.sounds.filter((entry) => existing.has(entry.soundId));
  const wantedIds = new Set(wanted.map((entry) => entry.soundId));
  const active = new Set(activeIds);
  return {
    start: wanted.map((entry) => entry.soundId).filter((id) => !active.has(id)),
    stop: activeIds.filter((id) => !wantedIds.has(id)),
    volumes: new Map(wanted.map((entry) => [entry.soundId, entry.volume])),
  };
}

/**
 * Whether a scene matches what is playing now, so the UI can highlight it.
 * @param {import("./model.js").Scene} scene
 * @param {string[]} activeIds
 */
export function isSceneActive(scene, activeIds) {
  if (scene.sounds.length === 0) return false;
  const active = new Set(activeIds);
  const ids = new Set(scene.sounds.map((entry) => entry.soundId));
  return ids.size === active.size && [...ids].every((id) => active.has(id));
}
