// The trainer's practice screen (D-067): a full-window dark screen opened by Start, read from about 2 m. The music
// count is the biggest thing; NOW and NEXT the same size ("NEXT 6 on 7"); the phrase strip below. The chosen support
// step takes these away one by one, down to only the new-phrase sign with "Eyes off" (D-071). No flashing on every
// beat: count 1 of an eight turns the count's frame white and a new phrase turns it amber with the words NEW PHRASE.
// Keys: Space or Esc stop, ↑ ↓ tempo ±2 (the place in the phrase is kept), F full screen. The screen is kept awake while it runs. Nothing is recorded.

import { el } from "../dom.js";
import { createShell } from "./dialog_shell.js";
import { EIGHT, PHRASE, announceDue, announceText, frame, moveAt, musicPlace, phraseBars, supportHelp, supportShows }
  from "./phrase_math.js";
import { startMetronome } from "./trainer_audio.js";
import { buildStrip } from "./trainer_strip.js";
import { blockAt } from "./song_mix.js";

export const TEMPO = { min: 60, max: 260, step: 2, start: 120 };
const COUNT_IN = 8;            // one eight of clicks before the first move; its last four show 5 6 7 8
const SHOW_COUNT_IN_FROM = 5;
const SPEAK_AHEAD_BEATS = 2;   // the next move is spoken this many beats before it starts (3 above FAST_BPM)
const FAST_BPM = 180;

function mod(n, m) {
  return ((n % m) + m) % m;
}

function setText(node, text) {
  if (node.textContent !== text) node.textContent = text;
}

function setFlag(node, name, on) {
  if (on && !node.hasAttribute(name)) node.setAttribute(name, "");
  else if (!on && node.hasAttribute(name)) node.removeAttribute(name);
}

function errorText(error) {
  return error && error.message ? error.message : String(error);
}

function soundsFor(lengths, showMoves, moveSound) {
  return (beat) => {
    if (beat < 0) return ["countIn"];
    const place = musicPlace(beat);
    let base = place.count % 2 === 0 ? "backbeat" : "beat";
    if (place.count === 1) base = place.eight === 1 ? "phrase" : "eight";
    const starts = showMoves && moveSound && moveAt(lengths, beat).startBeat === beat;
    return starts ? [base, "moveStart"] : [base];
  };
}

function buildScreen(levelName) {
  const count = el("span", { class: "ts-digit", "data-screen": "count" });
  const countLabel = el("span", { class: "ts-count-label", "data-screen": "countlabel" });
  const countBox = el("div", { class: "ts-count", "data-screen": "countbox" }, countLabel, count,
    el("span", { class: "ts-count-name", text: "music count" }));
  const now = el("span", { class: "ts-value", "data-screen": "now" });
  const next = el("span", { class: "ts-value", "data-screen": "next" });
  const nextPhrase = el("p", { class: "ts-next-phrase", "data-screen": "nextphrase" });
  const blockName = el("span", { class: "ts-block-name" });
  const blockInfo = el("span", { class: "ts-block-info" });
  const block = el("p", { class: "ts-block", "data-screen": "block" }, blockName, " ", blockInfo);
  const tempo = el("p", { class: "ts-tempo", "data-screen": "tempo" });
  const message = el("p", { class: "ts-message", "aria-live": "assertive" });
  const live = el("div", { class: "visually-hidden", "aria-live": "polite", "aria-atomic": "true", "data-screen": "live" });
  const stop = el("button", { type: "button", class: "ts-stop", text: "Stop" });
  const resume = el("button", { type: "button", class: "ts-resume", text: "Sound paused – tap to continue", hidden: true });
  const slower = el("button", { type: "button", "aria-label": "Slower", text: "−" });
  const faster = el("button", { type: "button", "aria-label": "Faster", text: "+" });
  // An iPhone cannot show a page element full screen (the home-screen app is full screen already).
  const full = el("button", { type: "button", text: "Full screen", hidden: !document.fullscreenEnabled });
  const strip = buildStrip();
  const moves = el("div", { class: "ts-moves" },
    el("p", { class: "ts-line" }, el("span", { class: "ts-word", text: "NOW" }), now),
    el("p", { class: "ts-line" }, el("span", { class: "ts-word", text: "NEXT" }), next),
    nextPhrase,
    block,
    el("p", { class: "ts-clock-hint", text: "Count out loud: 1 to 8" }));
  const parts = [
    el("div", { class: "ts-top" }, el("p", { class: "ts-level", text: levelName }), tempo, message, resume,
      el("div", { class: "ts-buttons" }, slower, faster, stop, full)),
    el("div", { class: "ts-main" }, countBox, moves),
    strip.node,
    el("p", { class: "ts-keys", text: "Space or Esc: stop · ↑ ↓: tempo · F: full screen" }),
    live,
  ];
  return { count, countLabel, countBox, now, next, nextPhrase, block, blockName, blockInfo, tempo, message, live, stop,
    resume, slower, faster, full, strip, parts };
}

function showStripPhrase(ui, run, phraseStart) {
  if (run.phraseShown === phraseStart) return;
  run.phraseShown = phraseStart;
  const hasBars = run.showMoves && run.help.startCount;  // a bar draws the count its move starts on
  ui.strip.setBars(hasBars ? phraseBars(run.lengths, phraseStart) : []);
}

// "6 on 7", or only "6" when the support step leaves the count to you, or nothing with Eyes off.
function nextText(run, length, startCount) {
  if (!run.help.moves) return "";
  return run.help.startCount ? length + " on " + startCount : String(length);
}

function showCountIn(ui, run, beat) {
  const count = mod(beat, EIGHT) + 1;
  setText(ui.countLabel, "GET READY");
  setText(ui.count, count >= SHOW_COUNT_IN_FROM ? String(count) : "");
  setFlag(ui.countBox, "data-eight-start", false);
  setFlag(ui.countBox, "data-phrase", false);
  setText(ui.now, "");
  setText(ui.next, run.showMoves ? nextText(run, run.lengths[0], 1) : "");
  setText(ui.nextPhrase, "");
  showStripPhrase(ui, run, 0);
  ui.strip.setPlace(null, null, run.showMoves ? 0 : null);
  return null;
}

// Song mix: the block now in large type, then (smaller) which phrase of the song, its level and the next block.
function showBlock(ui, run, beat) {
  if (!run.blocks || !run.help.moves) return;
  const { now, next } = blockAt(run.blocks, Math.max(0, beat));
  const phrase = Math.floor(Math.max(0, beat) / PHRASE) + 1;
  if (!run.help.eights) {  // a new block starts on count 1 of an eight, so it would give the eight away
    setText(ui.blockInfo, "phrase " + phrase + " of " + run.phrases);
    return;
  }
  setText(ui.blockName, (beat < 0 ? "FIRST " : "") + now.name);
  setText(ui.blockInfo, "phrase " + phrase + " of " + run.phrases + " · " + now.level
    + (next ? " · next " + next.name + " (" + next.level + ")" : " · the last block"));
}

// The end of a song: the beat, the voice, the frame loop and the wake lock stop, the screen and the screen reader
// say so, and keys no longer change anything; Stop goes back to the setup.
function finishSong(ui, run) {
  run.finished = true;
  run.metronome.stop();
  cancelAnimationFrame(run.frameId);
  if (window.speechSynthesis) window.speechSynthesis.cancel();
  if (run.wake) run.wake.release().catch((error) => run.report("Screen lock: " + errorText(error)));
  run.wake = null;
  setText(ui.countLabel, "SONG FINISHED");
  for (const node of [ui.count, ui.now, ui.next, ui.nextPhrase]) setText(node, "");
  setText(ui.blockName, "");
  setText(ui.blockInfo, "Stop, then Start for the same song or New mix for another.");
  setText(ui.live, "Song finished.");
  ui.strip.setPlace(null, null, null);
  return null;
}

function isPastEnd(run, beat) {
  return Boolean(run.endBeat) && beat >= run.endBeat;
}

function showBeat(ui, run, beat) {
  if (run.finished) return null;
  if (isPastEnd(run, beat)) return finishSong(ui, run);
  showBlock(ui, run, beat);
  if (beat < 0) return showCountIn(ui, run, beat);
  const f = frame(run.lengths, beat);
  const newPhrase = f.count === 1 && f.eight === 1;
  setText(ui.countLabel, newPhrase ? "NEW PHRASE" : "");
  setFlag(ui.countBox, "data-eight-start", run.help.eights ? f.count === 1 : newPhrase);
  setFlag(ui.countBox, "data-phrase", newPhrase);
  setText(ui.count, supportShows(run.support, beat) ? String(f.count) : "");
  const phraseStart = beat - mod(beat, PHRASE);
  showStripPhrase(ui, run, phraseStart);
  const nowStart = beat - f.now.countInMove + 1;
  if (run.help.eights) {
    ui.strip.setPlace(beat - phraseStart, run.showMoves ? nowStart : null, run.showMoves ? f.next.startBeat : null,
      run.help.playhead);
  }
  if (run.showMoves && run.help.moves) {
    setText(ui.now, String(f.now.length));
    const last = isPastEnd(run, f.next.startBeat);  // the song ends after this move
    setText(ui.next, last ? "end" : nextText(run, f.next.length, f.next.startCount));
    setText(ui.nextPhrase, f.next.newPhrase && !last ? "NEW PHRASE" : "");
  }
  return f;
}

// After a beat is drawn: one polite line when the move changes, and the optional voice before the next move.
function afterBeat(ui, run, beat, f) {
  if (!run.showMoves || run.finished) return;
  if (f && run.help.moves) {
    const nowStart = beat - f.now.countInMove + 1;
    if (nowStart !== run.nowStart) {
      run.nowStart = nowStart;
      setText(ui.live, "Now " + f.now.length + ". Next " + nextText(run, f.next.length, f.next.startCount) + ".");
    }
  }
  const upcoming = f ? f.next : { startBeat: 0, length: run.lengths[0], startCount: 1 };
  if (isPastEnd(run, upcoming.startBeat)) return;  // no move comes after the song
  const ahead = run.bpm > FAST_BPM ? SPEAK_AHEAD_BEATS + 1 : SPEAK_AHEAD_BEATS;
  if (!run.speak || !window.speechSynthesis || !announceDue(upcoming.startBeat, beat, run.announced, ahead)) return;
  run.announced = upcoming.startBeat;
  const voice = window.speechSynthesis;
  if (voice.speaking || voice.pending) voice.cancel();  // cancelling right before speaking can drop the line
  const line = new SpeechSynthesisUtterance(announceText(upcoming.length,
    run.help.startCount ? upcoming.startCount : null));
  line.lang = "en-US";  // English words even on a Swedish system voice
  line.onerror = (event) => {
    if (event.error !== "interrupted" && event.error !== "canceled") run.report("The voice did not speak: " + event.error);
  };
  voice.speak(line);
}

// iPhone speaks only when the first line comes straight from a tap: a silent line in the Start tap opens the voice.
function openVoice(run) {
  if (!run.speak || !window.speechSynthesis) return;
  const silent = new SpeechSynthesisUtterance(" ");
  silent.volume = 0;
  window.speechSynthesis.speak(silent);
}

// Asks for a screen wake lock; the browser drops it when the tab is hidden, so it is asked for again on return.
function keepAwake(run, report) {
  if (!navigator.wakeLock) {
    report("This device may lock the screen while you dance: set Auto-Lock to Never while practising.");
    return;
  }
  if (run.closed || (run.wake && !run.wake.released)) return;
  navigator.wakeLock.request("screen").then((lock) => {
    if (run.closed) lock.release().catch((error) => report("Screen lock: " + errorText(error)));
    else run.wake = lock;
  }).catch((error) => report("The screen may dim: " + errorText(error)));
}

// Opens the screen and starts the beat. `options`: lengths, bpm, support, showMoves, moveSound, speak, levelName,
// opener (the Start button), say (the page's message line), onTempo(bpm), onClose().
export function openPracticeScreen(options) {
  const ui = buildScreen(options.levelName);
  const shell = createShell({ label: "Practice screen", className: "trainer-screen", opener: options.opener,
    say: options.say });
  shell.dialog.append(...ui.parts);
  if (!options.showMoves) shell.dialog.setAttribute("data-clock", "");
  shell.dialog.setAttribute("data-support", options.support);
  const report = (text) => setText(ui.message, text);
  const run = { ...options, help: supportHelp(options.support), phraseShown: null, metronome: null, frameId: 0,
    last: null, announced: null, nowStart: null, wake: null, closed: false, report, heard: false };
  const onState = (state) => {  // offer to continue once the sound has run and then stopped
    if (state === "running") run.heard = true;
    ui.resume.hidden = run.closed || !run.heard || state === "running";
  };
  const resume = () => run.metronome.resume().catch((error) => report("The sound did not continue: " + errorText(error)));
  const startBeat = () => {
    run.metronome = startMetronome({ bpm: run.bpm, countIn: COUNT_IN,
      soundsFor: soundsFor(run.lengths, run.showMoves, run.moveSound),
      onError: (error) => report("The sound did not start: " + errorText(error)), onState,
      endBeat: run.endBeat || Infinity });
    setText(ui.tempo, run.bpm + " BPM");
  };
  const tick = () => {
    if (!shell.isOpen() || run.finished) return;
    const beat = Math.floor(run.metronome.beatNow());
    if (beat !== run.last && beat >= -COUNT_IN) {
      run.last = beat;
      afterBeat(ui, run, beat, showBeat(ui, run, beat));
    }
    run.frameId = requestAnimationFrame(tick);
  };
  const changeTempo = (delta) => {
    if (run.finished) return;
    const bpm = Math.min(TEMPO.max, Math.max(TEMPO.min, run.bpm + delta));
    if (bpm === run.bpm) return;
    run.bpm = bpm;
    options.onTempo(bpm);
    run.metronome.setBpm(bpm);  // the beat goes on from where it is; no new count-in
    setText(ui.tempo, bpm + " BPM");
  };
  const onVisible = () => {
    if (document.visibilityState !== "visible" || run.finished) return;
    keepAwake(run, report);
    resume();  // back from another app or a locked screen
  };
  const stop = () => shell.close();
  const full = () => shell.toggleFull(report);
  const slower = () => changeTempo(-TEMPO.step);
  const faster = () => changeTempo(TEMPO.step);
  shell.bind({ " ": stop, Escape: stop, f: full, ArrowUp: faster, ArrowDown: slower },
    [[ui.stop, stop], [ui.full, full], [ui.slower, slower], [ui.faster, faster], [ui.resume, resume]]);
  shell.onClose(() => {
    run.closed = true;
    document.removeEventListener("visibilitychange", onVisible);
    cancelAnimationFrame(run.frameId);
    run.metronome.stop();
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    if (run.wake) run.wake.release().catch((error) => options.say("Screen lock: " + errorText(error)));
    options.onClose();
  });
  startBeat();
  openVoice(run);
  showBeat(ui, run, -COUNT_IN);
  shell.open();
  keepAwake(run, report);
  document.addEventListener("visibilitychange", onVisible);
  run.frameId = requestAnimationFrame(tick);
  return { close: stop };
}
