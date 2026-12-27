// The phrasing trainer (D-066, D-067, D-070): practise keeping the music's count while moves of different lengths
// follow each other. Setup (light, in the page) chooses a level, tempo, support step and sounds and previews one phrase;
// Start opens the dark practice screen (trainer_screen.js). Levels follow PHRASING_PRACTICE_PLAN.md. It needs no
// plan and no audio file; only the settings are remembered, in this browser (trainer_settings.js). It follows its
// own beat clock and judges nothing about the dancing.

import { el } from "../dom.js";
import { COMBINATIONS, EIGHT, landingNote, layout, parseSequence, phraseBars, seededRandom, socialPhrase }
  from "./phrase_math.js";
import { TEMPO, openPracticeScreen } from "./trainer_screen.js";
import { DEFAULTS, forgetSettings, loadSettings, saveSettings } from "./trainer_settings.js";
import { LEVELS, applySettings, buildSetup, comboValue, levelOf, levelTitle, readSettings, setCombo, setTempo,
  showComboTab } from "./trainer_setup.js";
import { renderQuiz } from "./trainer_quiz.js";
import { phraseCount, setlistRows, songMix } from "./song_mix.js";
import { newSeed, readSong } from "./trainer_song.js";

const SOCIAL_PHRASES = 40;  // random phrases made at start; they repeat after that
const NOT_FOR_SPACE = "input, button, select, textarea, a, label, [contenteditable], [role=dialog]";

let screen = null;  // the open practice screen

export function trainerRunning() {
  return screen !== null;
}

export function stopTrainer() {
  if (screen) screen.close();
}

// The song for the Song mix level at `bpm` (by default the tempo shown, or the last good one); throws when no level
// is chosen. The song's length in phrases follows the tempo: about `minutes` long at that tempo.
function currentMix(ui, bpm = readSettings(ui, DEFAULTS.tempo).tempo) {
  const s = readSong(ui.song);
  return songMix({ seed: s.songSeed, phrases: phraseCount(s.songMinutes, bpm), mode: s.songMode, levels: s.songLevels });
}

// The repeating move lengths of the chosen level (throws on a bad own sequence or a song without levels).
function lengthsFor(ui) {
  const level = levelOf(ui);
  if (level === "clock") return [EIGHT];
  if (level === "sixes") return [6, 6, 6, 6];
  if (level === "combos") return COMBINATIONS[comboValue(ui)].lengths;
  if (level === "song") return currentMix(ui).lengths;
  if (level === "own") return parseSequence(ui.own.value);
  const rng = seededRandom(Date.now());
  return Array.from({ length: SOCIAL_PHRASES }, () => socialPhrase(rng, { allowTwos: ui.twos.checked })).flat();
}

function summaryText(ui, level) {
  if (level === "clock") {
    return "The beat only. Count 1 of each eight has its own sound; a new 32-count phrase starts with a crash. "
      + "Say 1 to 8 out loud, and say ONE louder at each new phrase.";
  }
  if (level === "social") {
    return "A new mix every phrase: sixes, eights, fours" + (ui.twos.checked ? " and two-count fixers" : "")
      + ". Every phrase fills exactly 32 counts, so a new move always starts on count 1 of the phrase.";
  }
  if (level === "song") return songText(ui);
  const lengths = parseOrMessage(ui);
  if (typeof lengths === "string") return lengths;
  const starts = layout(lengths).map((m) => m.startCount).join(", ");
  return "Moves: " + lengths.join(" ") + " · they start on counts " + starts + " · " + landingNote(lengths);
}

function songText(ui) {
  try {
    const mix = currentMix(ui);
    const s = readSong(ui.song);
    const first = mix.blocks.filter((b) => b.phrase === 0).map((b) => b.name).join(", then ");
    return "A song of about " + s.songMinutes + " minutes: " + mix.phrases + " phrases, starting with " + first + ". "
      + "Every phrase is filled with whole combinations, so each new phrase starts a new block on count 1. Start "
      + "plays this song; New mix makes another.";
  } catch (error) {
    return error.message;
  }
}

function showSetlist(ui, level) {
  const isSong = level === "song";
  ui.song.listBox.hidden = !isSong;
  ui.song.levelBox.hidden = readSong(ui.song).songMode !== "pick";
  if (!isSong) return;
  let rows = [];
  try {
    rows = setlistRows(currentMix(ui));
  } catch {
    rows = [];  // no level chosen: the summary line says so
  }
  ui.song.setlist.replaceChildren(...rows.map((row) => el("li", { text: row })));
  ui.song.listTitle.textContent = "Show the whole song (" + rows.length + " phrases)";
}

function parseOrMessage(ui) {
  try {
    return lengthsFor(ui);
  } catch (error) {
    return error.message;
  }
}

function refresh(ui, quiz) {
  const level = levelOf(ui);
  for (const [id, node] of Object.entries(ui.options)) node.hidden = id !== level;
  ui.levelOptions.hidden = !Object.hasOwn(ui.options, level);  // no empty gap for levels without options
  ui.cards.marks.forEach((mark, i) => { mark.textContent = ui.cards.radios[i].checked ? "chosen" : ""; });
  const isQuiz = level === "quiz";
  for (const node of [ui.preview, ui.startArea, ui.settings]) node.hidden = isQuiz;
  quiz.hidden = !isQuiz;
  if (isQuiz && !quiz.childElementCount) renderQuiz(quiz);
  if (isQuiz) return;
  const noStrip = level === "social" || level === "song";
  const lengths = level === "clock" || noStrip ? null : parseOrMessage(ui);
  ui.strip.node.hidden = noStrip;
  showSetlist(ui, level);
  ui.strip.setBars(Array.isArray(lengths) ? phraseBars(lengths, 0) : []);
  ui.strip.setPlace(null, null, null);
  const text = summaryText(ui, level);
  if (ui.summary.textContent !== text) ui.summary.textContent = text;  // the live line speaks only on a real change
}

function readTempo(ui) {
  const bpm = Number(ui.tempo.number.value);
  if (!Number.isFinite(bpm) || bpm < TEMPO.min || bpm > TEMPO.max) {
    throw new Error("Use a tempo from " + TEMPO.min + " to " + TEMPO.max + " beats per minute");
  }
  return Math.round(bpm);
}

function start(ui, app, remember, afterClose) {
  if (screen) return;
  const bpm = readTempo(ui);
  const s = readSettings(ui, bpm);
  const mix = s.level === "song" ? currentMix(ui, bpm) : null;
  const lengths = mix ? mix.lengths : lengthsFor(ui);
  const song = mix ? { endBeat: lengths.reduce((sum, n) => sum + n, 0), blocks: mix.blocks, phrases: mix.phrases } : {};
  screen = openPracticeScreen({
    lengths, bpm, support: s.support, showMoves: s.level !== "clock", moveSound: s.moveSound, speak: s.speak,
    levelName: levelTitle(s.level), opener: ui.start, say: (text) => app.say(text),
    onTempo: (next) => { setTempo(ui, next); remember(); },
    onClose: () => {
      screen = null;
      afterClose();  // the setup shows what a tempo changed during the run (the song's phrases, the summary)
    },
    ...song,
  });
}

function bindTempo(ui, changed) {
  const set = (bpm) => {
    setTempo(ui, Math.min(TEMPO.max, Math.max(TEMPO.min, bpm)));
    changed();
  };
  ui.tempo.number.addEventListener("input", () => {
    ui.tempo.slider.value = ui.tempo.number.value;
    changed();
  });
  ui.tempo.slider.addEventListener("input", () => set(Number(ui.tempo.slider.value)));
  ui.tempo.slower.addEventListener("click", () => set(Number(ui.tempo.slider.value) - TEMPO.step));
  ui.tempo.faster.addEventListener("click", () => set(Number(ui.tempo.slider.value) + TEMPO.step));
  ui.tempo.presets.forEach((button) => button.addEventListener("click", () => set(Number(button.textContent))));
}

// Space starts from Setup only when no control has focus (so it never toggles a radio or scrolls by mistake).
function bindSpace(root, ui, begin) {
  const onKey = (event) => {
    if (!root.isConnected) {
      document.removeEventListener("keydown", onKey);
      return;
    }
    if (event.key !== " " || event.repeat || event.defaultPrevented || screen) return;
    if (event.ctrlKey || event.metaKey || event.altKey || levelOf(ui) === "quiz") return;
    if (event.target instanceof Element && event.target.closest(NOT_FOR_SPACE)) return;
    event.preventDefault();
    begin();
  };
  document.addEventListener("keydown", onKey);
}

export function renderTrainer(main, app) {
  const ui = buildSetup();
  const quiz = el("section", { class: "trainer-quiz", "aria-label": "Quiz", hidden: true });
  let lastTempo = DEFAULTS.tempo;
  const remember = () => {
    const settings = readSettings(ui, lastTempo);
    lastTempo = settings.tempo;
    const problem = saveSettings(settings);
    if (problem) app.say(problem);
  };
  const changed = () => {
    refresh(ui, quiz);
    remember();
  };
  const settings = loadSettings(LEVELS.map((level) => level.id), TEMPO);
  lastTempo = settings.tempo;
  applySettings(ui, settings);
  const song = ui.song;
  const inputs = [...ui.cards.radios, ...ui.support.radios, ...ui.combo.radios, ui.twos, ui.moveSound, ui.speak,
    ...song.minutes, ...song.modes, ...song.levels];
  inputs.forEach((input) => input.addEventListener("change", changed));
  ui.combo.tabs.forEach((tab) => tab.addEventListener("change", () => {
    showComboTab(ui, tab.value);
    if (COMBINATIONS[comboValue(ui)].level !== tab.value) setCombo(ui, COMBINATIONS.findIndex((c) => c.level === tab.value));
    changed();
  }));
  song.newMix.addEventListener("click", () => {
    song.seed = newSeed();
    changed();
  });
  ui.own.addEventListener("input", changed);
  bindTempo(ui, changed);
  const begin = () => app.run(async () => start(ui, app, remember, () => refresh(ui, quiz)));
  ui.start.addEventListener("click", begin);
  ui.forget.addEventListener("click", () => {
    const problem = forgetSettings();
    app.say(problem || "Settings forgotten. The trainer is back to its first settings.");
    applySettings(ui, DEFAULTS);
    lastTempo = DEFAULTS.tempo;
    refresh(ui, quiz);
  });
  const root = el("div", { class: "trainer" },
    el("h2", { text: "Phrasing trainer" }),
    el("p", { class: "trainer-intro", text: "Keep the music's count while your moves change length. Think in pairs: "
      + "a six is 3 pairs, an eight 4, a four 2, a two 1; every 4 pairs you are back on count 1. Say the music "
      + "count out loud while you dance." }),
    ui.cards.fieldset, ui.settings, ui.preview, ui.startArea, quiz,
    el("p", { class: "trainer-forget" }, ui.forget,
      el("span", { class: "hint", text: " Your level, tempo and sound choices are kept in this browser only." })));
  bindSpace(root, ui, begin);
  main.append(root);
  refresh(ui, quiz);
}
