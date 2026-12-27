// The trainer's remembered settings (D-067, the user's choice): level, tempo, support step, sound switches and level
// options, kept in this browser only (localStorage), never scores or history, and never in the project's data.
// "Forget my settings" removes them. Saved values are checked one by one when read; anything missing or broken
// falls back to its default, so a damaged entry can never stop the page.

import { COMBINATIONS, COMBINATION_LEVELS, SUPPORT_STEPS } from "./phrase_math.js";
import { SONG_MINUTES, SONG_MODES } from "./song_mix.js";

export const SETTINGS_KEY = "lindypal.trainer.settings.v1";
const MAX_OWN_LENGTH = 200;

export const DEFAULTS = Object.freeze({
  level: "clock", tempo: 120, support: "full", moveSound: true, speak: false, twos: false, combo: 0, own: "6 6 4",
  songMinutes: 3, songMode: "build", songLevels: Object.freeze(["beginner", "intermediate"]), songSeed: 1,
});
const SEED_LIMIT = 2 ** 32;

function isLevelList(v) {
  return Array.isArray(v) && v.length <= COMBINATION_LEVELS.length && new Set(v).size === v.length
    && v.every((level) => COMBINATION_LEVELS.includes(level));
}

function pick(saved, key, isValid) {
  return Object.prototype.hasOwnProperty.call(saved, key) && isValid(saved[key]) ? saved[key] : DEFAULTS[key];
}

// The saved settings, checked; the defaults when there are none or they cannot be read.
export function loadSettings(levelIds, tempoRange) {
  let saved;
  try {
    saved = JSON.parse(window.localStorage.getItem(SETTINGS_KEY) || "{}");
  } catch {
    return { ...DEFAULTS, songLevels: [...DEFAULTS.songLevels] };  // unreadable or blocked storage: the defaults (the page says nothing; nothing was lost)
  }
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) return { ...DEFAULTS, songLevels: [...DEFAULTS.songLevels] };
  const isBool = (v) => typeof v === "boolean";
  return {
    level: pick(saved, "level", (v) => levelIds.includes(v)),
    tempo: pick(saved, "tempo", (v) => Number.isInteger(v) && v >= tempoRange.min && v <= tempoRange.max),
    support: pick(saved, "support", (v) => SUPPORT_STEPS.includes(v)),
    moveSound: pick(saved, "moveSound", isBool),
    speak: pick(saved, "speak", isBool),
    twos: pick(saved, "twos", isBool),
    combo: pick(saved, "combo", (v) => Number.isInteger(v) && v >= 0 && v < COMBINATIONS.length),
    own: pick(saved, "own", (v) => typeof v === "string" && v.length <= MAX_OWN_LENGTH),
    songMinutes: pick(saved, "songMinutes", (v) => SONG_MINUTES.includes(v)),
    songMode: pick(saved, "songMode", (v) => SONG_MODES.includes(v)),
    songLevels: [...pick(saved, "songLevels", isLevelList)],
    songSeed: pick(saved, "songSeed", (v) => Number.isInteger(v) && v >= 0 && v < SEED_LIMIT),
  };
}

// Saves the settings; returns an error message, or null when saved.
export function saveSettings(settings) {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    return null;
  } catch (error) {
    return "Your settings could not be remembered: " + (error && error.message ? error.message : error);
  }
}

export function forgetSettings() {
  try {
    window.localStorage.removeItem(SETTINGS_KEY);
    return null;
  } catch (error) {
    return "Your settings could not be forgotten: " + (error && error.message ? error.message : error);
  }
}
