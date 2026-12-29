// The trainer's setup controls (D-067, D-070): level cards (real radio inputs, so arrow keys work), level options
// (combinations as level tabs and cards, the Song mix controls), tempo (number, slider, − and +, presets), the support
// step, the sound switches, a preview of the chosen moves, a large Start button and "Forget my settings". Only builds
// and reads the controls; trainer.js wires them.

import { el } from "../dom.js";
import { COMBINATIONS, COMBINATION_LEVELS } from "./phrase_math.js";
import { TEMPO } from "./trainer_screen.js";
import { applySong, buildSongControls, readSong } from "./trainer_song.js";
import { buildStrip } from "./trainer_strip.js";

export const LEVELS = [
  { id: "clock", title: "Music clock", text: "Just the beat. Say 1 to 8 out loud; ONE louder at each new phrase." },
  { id: "sixes", title: "Four sixes", text: "Dance 6-count basics. The sixes start on counts 1, 7, 5, 3." },
  { id: "combos", title: "Combinations", text: "Blocks of moves that land back on count 1." },
  { id: "social", title: "Random social", text: "A new mix every phrase. Lead any move of the length shown." },
  { id: "song", title: "Song mix", text: "A whole song of combinations, phrase after phrase, at the levels you choose." },
  { id: "own", title: "Your own", text: "Type the counts of your moves and see where they land." },
  { id: "quiz", title: "Quiz", text: "Work it out in your head. No music." },
];
const SUPPORT = [
  { id: "full", label: "Full support", text: "the count on every beat, and the count each move starts on" },
  { id: "one", label: "Count 1 only", text: "the moves, and a sign on count 1 of each eight" },
  { id: "phrase", label: "Phrase only", text: "the moves, and a sign when a new phrase starts" },
  { id: "off", label: "Eyes off", text: "only a sign when a new phrase starts, to check yourself" },
];
const PRESETS = [120, 140, 160, 180];

function levelCards() {
  const radios = LEVELS.map((level) => el("input", { type: "radio", name: "trainer-level", value: level.id }));
  const marks = LEVELS.map(() => el("span", { class: "card-chosen" }));
  const cards = LEVELS.map((level, i) => el("label", { class: "level-card" }, radios[i],
    el("span", { class: "card-num", text: String(i + 1) }), el("span", { class: "card-title", text: level.title }),
    el("span", { class: "card-text", text: level.text }), marks[i]));
  const fieldset = el("fieldset", { class: "level-cards" }, el("legend", { text: "Level" }), cards);
  return { radios, marks, cards, fieldset };
}

function tempoControls() {
  const number = el("input", { type: "number", id: "trainer-tempo", min: TEMPO.min, max: TEMPO.max, step: TEMPO.step });
  const slider = el("input", { type: "range", min: TEMPO.min, max: TEMPO.max, step: TEMPO.step, "aria-label": "Tempo slider" });
  const slower = el("button", { type: "button", class: "tempo-step", "aria-label": "Slower", text: "−" });
  const faster = el("button", { type: "button", class: "tempo-step", "aria-label": "Faster", text: "+" });
  const presets = PRESETS.map((bpm) => el("button", { type: "button", class: "tempo-preset", text: String(bpm) }));
  const node = el("div", { class: "tempo" },
    el("label", { for: "trainer-tempo", class: "tempo-label" }, "Tempo (beats per minute)"),
    el("div", { class: "tempo-row" }, slower, number, faster, slider),
    el("div", { class: "tempo-row", role: "group", "aria-label": "Tempo presets" }, presets),
    el("p", { class: "hint", text: "Start slow (about 120). Social songs are often 140 to 180." }));
  return { number, slider, slower, faster, presets, node };
}

function capital(word) {
  return word[0].toUpperCase() + word.slice(1);
}

// Combinations as three level tabs and a card per combination (pattern large, note small); only the chosen tab's
// cards show. Both are real radio inputs.
function comboPicker() {
  const tabs = COMBINATION_LEVELS.map((level) => el("input", { type: "radio", name: "combo-level", value: level }));
  const radios = COMBINATIONS.map((c, i) => el("input", { type: "radio", name: "trainer-combo", value: String(i) }));
  const cards = COMBINATIONS.map((c, i) => el("label", { class: "combo-card", "data-level": c.level }, radios[i],
    el("span", { class: "combo-name", text: c.name }), " ", el("span", { class: "combo-note", text: c.note })));
  const node = el("fieldset", { class: "combo-picker" }, el("legend", { text: "Combination" }),
    el("div", { class: "combo-tabs" }, tabs.map((tab, i) =>
      el("label", { class: "combo-tab" }, tab, " " + capital(COMBINATION_LEVELS[i])))),
    el("div", { class: "combo-cards" }, cards));
  return { tabs, radios, cards, node };
}

export function comboValue(ui) {
  const checked = ui.combo.radios.find((radio) => radio.checked);
  return checked ? Number(checked.value) : 0;
}

export function showComboTab(ui, level) {
  ui.combo.tabs.forEach((tab) => { tab.checked = tab.value === level; });
  ui.combo.cards.forEach((card) => { card.hidden = card.dataset.level !== level; });
}

export function setCombo(ui, index) {
  ui.combo.radios[index].checked = true;
  showComboTab(ui, COMBINATIONS[index].level);
}

function supportChoice() {
  const radios = SUPPORT.map((step) => el("input", { type: "radio", name: "trainer-support", value: step.id }));
  const fieldset = el("fieldset", { class: "support" }, el("legend", { text: "How much the screen helps" }),
    SUPPORT.map((step, i) => el("label", {}, radios[i], " " + step.label + " ",
      el("span", { class: "hint", text: "(" + step.text + ")" }))));
  return { radios, fieldset };
}

export function buildSetup() {
  const cards = levelCards();
  const tempo = tempoControls();
  const support = supportChoice();
  const combo = comboPicker();
  const song = buildSongControls();
  const twos = el("input", { type: "checkbox", id: "trainer-twos" });
  // Not "numeric": a phone's digit keypad has no space key.
  const own = el("input", { type: "text", id: "trainer-own", inputmode: "text", autocomplete: "off" });
  const moveSound = el("input", { type: "checkbox", id: "trainer-move-sound" });
  const speak = el("input", { type: "checkbox", id: "trainer-speak" });
  const options = {
    combos: combo.node,
    song: song.node,
    social: el("label", {}, twos, " Include two-count fixers"),
    own: el("label", { for: "trainer-own" }, "Your moves (counts) ", own),
  };
  const strip = buildStrip();
  const summary = el("p", { class: "preview-text", "data-trainer": "summary", "aria-live": "polite" });
  const preview = el("section", { class: "preview", "data-trainer": "preview", "aria-label": "Preview" },
    el("h3", { text: "Preview" }), strip.node, song.listBox, summary);
  const start = el("button", { type: "button", class: "start-big", text: "Start" });
  const forget = el("button", { type: "button", class: "forget", text: "Forget my settings" });
  const sounds = el("fieldset", { class: "sounds" }, el("legend", { text: "Sounds" }),
    el("label", {}, moveSound, " Low sound on each move start"),
    el("label", {}, speak, " Say the next move (\"six on seven\", or just \"six\" with less screen help; the voice's timing is approximate)"));
  const startArea = el("div", { class: "start-area" }, start,
    el("p", { class: "hint", text: "Space starts and stops too (click an empty spot first, so no button is selected)." }));
  const levelOptions = el("div", { class: "level-options" }, Object.values(options));
  const settings = el("div", { class: "setup-settings" }, levelOptions, tempo.node, support.fieldset, sounds);
  return { cards, tempo, support, combo, song, twos, own, moveSound, speak, options, levelOptions, strip, summary,
    preview, start, forget, startArea, settings };
}

export function levelOf(ui) {
  const checked = ui.cards.radios.find((r) => r.checked);
  return checked ? checked.value : LEVELS[0].id;
}

export function levelTitle(id) {
  return LEVELS.find((level) => level.id === id).title;
}

export function setTempo(ui, bpm) {
  ui.tempo.number.value = String(bpm);
  ui.tempo.slider.value = String(bpm);
}

export function applySettings(ui, s) {
  ui.cards.radios.forEach((r) => { r.checked = r.value === s.level; });
  ui.support.radios.forEach((r) => { r.checked = r.value === s.support; });
  setTempo(ui, s.tempo);
  ui.moveSound.checked = s.moveSound;
  ui.speak.checked = s.speak;
  ui.twos.checked = s.twos;
  setCombo(ui, s.combo);
  ui.own.value = s.own;
  applySong(ui.song, s);
}

// The settings shown now (the tempo only when it is a whole number in range; otherwise the last good one).
export function readSettings(ui, fallbackTempo) {
  const bpm = Number(ui.tempo.number.value);
  const tempo = Number.isInteger(bpm) && bpm >= TEMPO.min && bpm <= TEMPO.max ? bpm : fallbackTempo;
  const support = ui.support.radios.find((r) => r.checked);
  return { level: levelOf(ui), tempo, support: support ? support.value : "full", moveSound: ui.moveSound.checked,
    speak: ui.speak.checked, twos: ui.twos.checked, combo: comboValue(ui), own: ui.own.value, ...readSong(ui.song) };
}
