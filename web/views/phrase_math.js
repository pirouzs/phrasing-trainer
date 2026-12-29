// Phrase arithmetic for the phrasing trainer (D-066): pure helpers, no DOM and no audio. A beat is a whole number
// from 0 (count 1 of the first eight of the first phrase); negative beats are the count-in. The music counts in
// eights and phrases of four eights (32 beats); a move is a whole number of counts. A sequence of move lengths
// repeats for as long as the trainer runs.

export const EIGHT = 8;
export const PHRASE = 32;
const EIGHTS_IN_PHRASE = PHRASE / EIGHT;
const MAX_MOVE = 16;
const MAX_MOVES = 64;

// The combinations that land back on count 1 (each sums to whole eights), from beginner to advanced (the user's
// 2026-12-27 request; general Lindy hop teaching practice, not checked by a teacher).
export const COMBINATION_LEVELS = ["beginner", "intermediate", "advanced"];
const COMBINATION_LIST = [
  ["beginner", [8, 8, 8, 8], "a phrase of eights: swing-outs, circles, 8-count basics"],
  ["beginner", [6, 2], "a turn and a two-count fixer make one eight"],
  ["beginner", [4, 4], "two fours make one eight"],
  ["beginner", [6, 6, 6, 6], "four sixes: three eights; they start on 1, 7, 5, 3"],
  ["beginner", [6, 6, 6, 6, 8], "four sixes, then a swing-out on the new phrase"],
  ["intermediate", [6, 6, 4], "two turns and a fixer: two eights"],
  ["intermediate", [8, 6, 6, 4], "a swing-out, two turns and a fixer: three eights"],
  ["intermediate", [8, 6, 6, 6, 6], "a swing-out, then four sixes: a full phrase"],
  ["intermediate", [6, 6, 8, 6, 6], "two turns, a swing-out in the middle, two turns"],
  ["intermediate", [8, 8, 6, 6, 4], "two swing-outs, two turns, a fixer"],
  ["intermediate", [8, 8, 8, 6, 2], "three eights, a turn and a fixer to land the phrase"],
  ["intermediate", [6, 6, 6, 6, 6, 2], "five sixes and a fixer"],
  ["advanced", [10, 6], "a swing-out stretched with a stop, then a turn"],
  ["advanced", [12, 12, 8], "long moves that still fill the phrase"],
  ["advanced", [6, 6, 6, 6, 4, 4], "four sixes, then footwork or breaks in the last eight"],
  ["advanced", [8, 8, 8, 7, 1], "end the phrase with a hit on a music accent"],
];
export const COMBINATIONS = COMBINATION_LIST.map(([level, lengths, note]) =>
  ({ level, name: lengths.join(" + "), lengths, note }));

const WORDS = ["", "ONE", "TWO", "THREE", "FOUR", "FIVE", "SIX", "SEVEN", "EIGHT", "NINE", "TEN", "ELEVEN",
  "TWELVE", "THIRTEEN", "FOURTEEN", "FIFTEEN", "SIXTEEN"];

export function lengthWord(length) {
  return WORDS[length] || String(length);
}

function mod(n, m) {
  return ((n % m) + m) % m;
}

// Count (1-8), eight in the phrase (1-4) and phrase number (from 1) of a beat >= 0.
export function musicPlace(beat) {
  return {
    count: mod(beat, EIGHT) + 1,
    eight: mod(Math.floor(beat / EIGHT), EIGHTS_IN_PHRASE) + 1,
    phrase: Math.floor(beat / PHRASE) + 1,
  };
}

export function placeText(beat) {
  const place = musicPlace(beat);
  return "count " + place.count + " of eight " + place.eight;
}

function total(lengths) {
  return lengths.reduce((sum, n) => sum + n, 0);
}

// Each move of one pass through the sequence with its start beat and the music count and eight it starts on.
export function layout(lengths) {
  let at = 0;
  return lengths.map((length, index) => {
    const place = musicPlace(at);
    const move = { index, length, startBeat: at, startCount: place.count, startEight: place.eight };
    at += length;
    return move;
  });
}

// A plain sentence on where one pass through the sequence ends and what it takes to land on count 1.
export function landingNote(lengths) {
  const sum = total(lengths);
  if (sum % PHRASE === 0) {
    const phrases = sum / PHRASE;
    return sum + " counts: " + (phrases === 1 ? "a full phrase" : phrases + " full phrases") + "; lands on count 1.";
  }
  if (sum % EIGHT === 0) return sum + " counts = " + sum / EIGHT + " eights; lands on count 1.";
  const short = EIGHT - (sum % EIGHT);
  return sum + " counts; the next round starts on count " + musicPlace(sum).count + ". To land on count 1, add "
    + short + (short === 1 ? " count." : " counts.");
}

// The move sounding at `beat` (>= 0) of the repeating sequence and the move after it.
export function moveAt(lengths, beat) {
  const cycle = total(lengths);
  if (!cycle) throw new Error("moveAt: empty sequence");
  let at = beat - mod(beat, cycle);
  for (let index = 0; index < lengths.length; index += 1) {
    if (beat < at + lengths[index]) {
      const nextIndex = (index + 1) % lengths.length;
      return {
        index, length: lengths[index], startBeat: at, countInMove: beat - at + 1,
        next: { index: nextIndex, length: lengths[nextIndex], startBeat: at + lengths[index] },
      };
    }
    at += lengths[index];
  }
  throw new Error("moveAt: beat outside the sequence");
}

// The start beats of the moves between `from` (inclusive) and `to` (exclusive), with each move's length.
function startsBetween(lengths, from, to) {
  const starts = new Map();
  let move = moveAt(lengths, from);
  if (move.startBeat === from) starts.set(from, move.length);
  while (move.next.startBeat < to) {
    starts.set(move.next.startBeat, move.next.length);
    move = moveAt(lengths, move.next.startBeat);
  }
  return starts;
}

// Everything the trainer shows at one beat: the music's place, this move, the next one, and the 32 boxes of the
// phrase with each move's start marked. Before beat 0 it gives the count-in only.
export function frame(lengths, beat) {
  if (beat < 0) return { countIn: -beat };
  const place = musicPlace(beat);
  const move = moveAt(lengths, beat);
  const phraseStart = beat - mod(beat, PHRASE);
  const starts = startsBetween(lengths, phraseStart, phraseStart + PHRASE);
  let shade = 0;
  const grid = [];
  for (let b = phraseStart; b < phraseStart + PHRASE; b += 1) {
    if (starts.has(b) && b !== phraseStart) shade = 1 - shade;
    grid.push({ count: musicPlace(b).count, now: b === beat, start: starts.get(b) || null, shade });
  }
  const nextPlace = musicPlace(move.next.startBeat);
  return {
    ...place,
    now: { length: move.length, countInMove: move.countInMove },
    next: { length: move.next.length, startBeat: move.next.startBeat, startCount: nextPlace.count,
      startEight: nextPlace.eight, newPhrase: mod(move.next.startBeat, PHRASE) === 0 },
    grid,
  };
}

// The moves drawn on one phrase (from `phraseStart`, a multiple of 32): each bar's first count in the phrase
// (0-31), how many counts it covers here, the move's full length and start beat; `tail` when it began in the
// phrase before, `cutEnd` when it goes on into the next one (four sixes cross the phrase edge every time).
export function phraseBars(lengths, phraseStart) {
  const end = phraseStart + PHRASE;
  const bars = [];
  const cycle = total(lengths);
  let { startBeat: at, index } = moveAt(lengths, phraseStart);
  while (at < end) {
    const length = lengths[index];
    const from = Math.max(at, phraseStart);
    const to = Math.min(at + length, end);
    const ordinal = Math.floor(at / cycle) * lengths.length + index;  // the move's number since beat 0
    bars.push({ start: from - phraseStart, span: to - from, length, moveStart: at, tail: at < phraseStart,
      cutEnd: at + length > end, ordinal });
    at += length;
    index = (index + 1) % lengths.length;
  }
  return bars;
}

// Support steps: the big count shows on every beat ("full"), on count 1 of each eight ("one"), or on count 1 of
// each phrase ("phrase" and "off"), so the screen can stop counting for you.
export const SUPPORT_STEPS = ["full", "one", "phrase", "off"];

// What else each step shows (D-071), so no step gives away the count it asks you to keep: the playhead and the
// count a move starts on (with the bars); the place among the four eights (with the strip); the moves themselves.
const SUPPORT_HELP = Object.freeze({
  full: Object.freeze({ playhead: true, startCount: true, eights: true, moves: true }),
  one: Object.freeze({ playhead: false, startCount: false, eights: true, moves: true }),
  phrase: Object.freeze({ playhead: false, startCount: false, eights: false, moves: true }),
  off: Object.freeze({ playhead: false, startCount: false, eights: false, moves: false }),
});

export function supportHelp(support) {
  return SUPPORT_HELP[support] || SUPPORT_HELP.full;
}

export function supportShows(support, beat) {
  if (support === "one") return mod(beat, EIGHT) === 0;
  if (support === "phrase" || support === "off") return mod(beat, PHRASE) === 0;
  return true;
}

// What the voice says before a move: its length and, when given, the count it starts on ("six on seven").
export function announceText(length, startCount = null) {
  const word = lengthWord(length).toLowerCase();
  return startCount === null ? word : word + " on " + lengthWord(startCount).toLowerCase();
}

// Whether to announce the move starting at `startBeat` now: once, when it is `ahead` beats away or closer (a move
// after a 1-count move is only one beat away; a slow frame may skip a beat).
export function announceDue(startBeat, beat, lastAnnounced, ahead) {
  const gap = startBeat - beat;
  return gap > 0 && gap <= ahead && startBeat !== lastAnnounced;
}

// The user's own sequence: whole numbers from 1 to 16 separated by spaces, commas or plus signs.
export function parseSequence(text) {
  const tokens = String(text).split(/[\s,+]+/).filter(Boolean);
  const problem = new Error("Use whole numbers from 1 to 16 for the counts of each move, like: 6 6 4");
  if (!tokens.length || tokens.length > MAX_MOVES) throw problem;
  return tokens.map((token) => {
    if (!/^\d+$/.test(token)) throw problem;
    const n = Number(token);
    if (n < 1 || n > MAX_MOVE) throw problem;
    return n;
  });
}

// A small seeded random source (mulberry32), so a level can be repeated and tested.
export function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickWeighted(rng, options) {
  const sum = options.reduce((s, o) => s + o.weight, 0);
  let r = rng() * sum;
  for (const option of options) {
    r -= option.weight;
    if (r < 0) return option.length;
  }
  return options[options.length - 1].length;
}

// Social dancing: mostly sixes and eights, some fours, and two-count fixers when allowed.
const SOCIAL_WEIGHTS = [{ length: 8, weight: 4 }, { length: 6, weight: 5 }, { length: 4, weight: 1 },
  { length: 2, weight: 1 }];

// Even lengths from `allowed` that fill exactly `remaining` (even) counts. Without twos it never leaves 2 counts.
function fill(rng, remaining, allowed) {
  const hasTwo = allowed.some((o) => o.length === 2);
  const out = [];
  let left = remaining;
  while (left > 0) {
    const options = allowed.filter((o) => o.length <= left && (hasTwo || left - o.length !== 2));
    const length = pickWeighted(rng, options);
    out.push(length);
    left -= length;
  }
  return out;
}

// One random phrase of social dancing: move lengths that fill exactly 32 counts.
export function socialPhrase(rng, { allowTwos = false } = {}) {
  return fill(rng, PHRASE, SOCIAL_WEIGHTS.filter((o) => allowTwos || o.length !== 2));
}

function shuffleIn(rng, right, wrong) {
  const choices = [...wrong];
  const answer = Math.floor(rng() * (choices.length + 1));
  choices.splice(answer, 0, right);
  return { choices, answer };
}

function landText(beat) {
  const phraseNote = beat >= PHRASE ? (mod(beat, PHRASE) === 0 ? " (a new phrase)" : " (next phrase)") : "";
  return placeText(beat) + phraseNote;
}

// "Where do I land?": a start place and one to `maxMoves` moves; the next move's start is the answer.
export function landQuiz(rng, { maxMoves = 3 } = {}) {
  const start = Math.floor(rng() * 16) * 2;  // an odd count somewhere in the phrase
  const moves = Array.from({ length: 1 + Math.floor(rng() * maxMoves) }, () => pickWeighted(rng, SOCIAL_WEIGHTS));
  const end = start + total(moves);
  const right = landText(end);
  const wrong = [];
  for (const shift of [2, -2, 4, -4, 8, -8, 6, -6, 10, 12]) {
    const text = landText(end + shift);
    if (end + shift > start && text !== right && !wrong.includes(text)) wrong.push(text);
    if (wrong.length === 3) break;
  }
  const article = (n) => (n === 8 || n === 11 ? "an " : "a ");
  const question = "You are on " + placeText(start) + ". You lead " + moves.map((m) => article(m) + m + "-count move")
    .join(", then ") + ". Where does your next move start?";
  return { kind: "land", question, start, moves, end, ...shuffleIn(rng, right, wrong) };
}

// "Fill to the phrase": counts left before the next phrase; exactly one choice fills them.
// With `maxMoves` 1 the gap is one move long and the choices are the single lengths 2, 4, 6 and 8.
export function fillQuiz(rng, { maxMoves = 3 } = {}) {
  const single = maxMoves === 1;
  const left = single ? 2 * (1 + Math.floor(rng() * 4)) : 2 * (1 + Math.floor(rng() * 8));  // counts left
  const moves = single ? [left] : fill(rng, left, SOCIAL_WEIGHTS);
  const right = moves.join(" + ");
  const wrong = single ? [2, 4, 6, 8].filter((n) => n !== left).map(String) : [];
  for (const delta of single ? [] : [2, -2, 4, -4, 6, -6, 8, 10]) {
    const sum = left + delta;
    if (sum >= 2 && wrong.length < 3) wrong.push(fill(rng, sum, SOCIAL_WEIGHTS).join(" + "));
  }
  const question = "You are on " + placeText(PHRASE - left) + " and want your next swing-out on count 1 of the next "
    + "phrase. Which moves fill the gap exactly?";
  return { kind: "fill", question, start: PHRASE - left, moves, gap: left, ...shuffleIn(rng, right, wrong) };
}

function pairsText(n) {
  return n + (n === 1 ? " pair" : " pairs");
}

// The answer explained with the pair rule (a pair is two counts; four pairs make an eight).
export function quizExplain(quiz) {
  const sum = total(quiz.moves);
  if (quiz.kind === "fill") {
    return "The gap is " + quiz.gap + " counts = " + pairsText(quiz.gap / 2) + ". " + quiz.moves.join(" + ") + " = "
      + pairsText(sum / 2) + ", so the next move starts on count 1 of the next phrase.";
  }
  const before = mod(quiz.start, EIGHT) / 2;
  const after = before + sum / 2;
  const eights = Math.floor(after / 4);
  const rest = after % 4;
  const start = before === 0 ? "You start on count 1 (0 pairs into the eight). "
    : "You start " + pairsText(before) + " into the eight. ";
  const moves = quiz.moves.length === 1 ? "A " + sum + " is " + pairsText(sum / 2) + ". "
    : quiz.moves.join(" + ") + " = " + sum + " counts = " + pairsText(sum / 2) + ". ";
  const parts = [eights ? eights + (eights === 1 ? " eight" : " eights") : "", rest || !eights ? pairsText(rest) : ""];
  return start + moves + before + " + " + sum / 2 + " = " + pairsText(after) + " = " + parts.filter(Boolean).join(" and ")
    + " → " + landText(quiz.end) + ".";
}

// Bars for moves laid from `start` (0-31) within one phrase; a bar past the phrase edge is cut.
export function barsFrom(start, moves) {
  const bars = [];
  let at = start;
  for (const length of moves) {
    if (at >= PHRASE) break;
    bars.push({ start: at, span: Math.min(length, PHRASE - at), length, moveStart: at, tail: false,
      cutEnd: at + length > PHRASE, ordinal: bars.length });
    at += length;
  }
  return bars;
}
