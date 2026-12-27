// The Song mix setup (D-070): song length (2, 3 or 4 minutes), how to mix the levels (pick levels, or build up from
// easy to hard), the levels to pick from, a New mix button and the list of phrases. Only builds and reads these
// controls; trainer.js wires them and song_mix.js makes the song. The mix's seed is kept with the settings, so the
// same song comes back until New mix is pressed.

import { el } from "../dom.js";
import { COMBINATION_LEVELS } from "./phrase_math.js";
import { SONG_MINUTES, SONG_MODES } from "./song_mix.js";

const MODE_LABELS = { pick: "Pick levels (mixed at random)", build: "Build up (easy → hard, an easy last phrase)" };
const SEED_LIMIT = 2 ** 32;

function capital(word) {
  return word[0].toUpperCase() + word.slice(1);
}

export function newSeed() {
  return crypto.getRandomValues(new Uint32Array(1))[0];
}

export function buildSongControls() {
  const minutes = SONG_MINUTES.map((m) => el("input", { type: "radio", name: "song-minutes", value: String(m) }));
  const modes = SONG_MODES.map((mode) => el("input", { type: "radio", name: "song-mode", value: mode }));
  const levels = COMBINATION_LEVELS.map((level) => el("input", { type: "checkbox", value: level }));
  const levelBox = el("div", { class: "song-levels" },
    levels.map((box, i) => el("label", {}, box, " " + capital(COMBINATION_LEVELS[i]))));
  const newMix = el("button", { type: "button", class: "new-mix", text: "New mix" });
  const node = el("div", { class: "song-controls" },
    el("fieldset", { class: "segmented" }, el("legend", { text: "Song length" }),
      minutes.map((radio, i) => el("label", {}, radio, " " + SONG_MINUTES[i] + " minutes"))),
    el("fieldset", {}, el("legend", { text: "How to mix the levels" }),
      modes.map((radio) => el("label", {}, radio, " " + MODE_LABELS[radio.value])), levelBox),
    newMix);
  const setlist = el("ol", { class: "setlist", "data-trainer": "setlist" });
  const listTitle = el("summary", { text: "Show the whole song" });
  const listBox = el("details", { class: "setlist-box" }, listTitle, setlist);  // folded, so Start stays near
  return { minutes, modes, levels, levelBox, newMix, node, setlist, listTitle, listBox, seed: 1 };
}

export function readSong(song) {
  const checked = (list) => list.find((input) => input.checked);
  return {
    songMinutes: Number((checked(song.minutes) || song.minutes[1]).value),
    songMode: (checked(song.modes) || song.modes[0]).value,
    songLevels: song.levels.filter((box) => box.checked).map((box) => box.value),
    songSeed: song.seed % SEED_LIMIT,
  };
}

export function applySong(song, s) {
  song.minutes.forEach((radio) => { radio.checked = Number(radio.value) === s.songMinutes; });
  song.modes.forEach((radio) => { radio.checked = radio.value === s.songMode; });
  song.levels.forEach((box) => { box.checked = s.songLevels.includes(box.value); });
  song.seed = s.songSeed;
}
