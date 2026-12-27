// Song mix (D-070): a whole song of combinations for the trainer, so the brain practises changing from one
// combination to the next at the chosen levels. Pure helpers, no DOM and no audio. Every phrase of 32 counts is
// filled with whole combinations (each lands on count 1), so a new phrase always starts a new block. Two ways to mix:
// "pick" draws from the chosen levels; "build" goes from beginner through intermediate to advanced and ends on an
// easy phrase. The same seed gives the same song; a longer "pick" song starts like the shorter one.

import { COMBINATIONS, COMBINATION_LEVELS, PHRASE, seededRandom } from "./phrase_math.js";

export const SONG_MODES = ["pick", "build"];
export const SONG_MINUTES = [2, 3, 4];
const BUILD_STEPS = [[0.3, "beginner"], [0.7, "intermediate"], [Infinity, "advanced"]];

function total(lengths) {
  return lengths.reduce((sum, n) => sum + n, 0);
}

// Phrases of 32 counts in a song of `minutes` at `bpm` beats per minute (at least one).
export function phraseCount(minutes, bpm) {
  return Math.max(1, Math.round((minutes * bpm) / PHRASE));
}

// The level of phrase `i` of `n` when the song builds up: easy start, harder middle, hardest late, easy last phrase.
// The steps are spread over the phrases before the last one, so four phrases already reach every level.
export function buildLevel(i, n) {
  if (n <= 2 || i === n - 1) return "beginner";
  const share = i / (n - 2);
  return BUILD_STEPS.find(([limit]) => share < limit)[1];
}

// The sums up to one phrase that blocks of these sizes can make exactly.
function reachable(sizes) {
  const sums = new Set([0]);
  for (let sum = 1; sum <= PHRASE; sum += 1) {
    if (sizes.some((size) => sums.has(sum - size))) sums.add(sum);
  }
  return sums;
}

// Whether the counts left after block `c` can be filled without starting with `c` again.
function finishesWithoutRepeat(pool, sums, c, left) {
  const rest = left - total(c.lengths);
  return rest === 0 || pool.some((d) => d.name !== c.name && total(d.lengths) <= rest && sums.has(rest - total(d.lengths)));
}

// Whole combinations from `pool` that fill exactly one phrase; never the same block twice in a row when another
// choice (now or later in the phrase) avoids it.
function fillPhrase(rng, pool, previous) {
  const sums = reachable([...new Set(pool.map((c) => total(c.lengths)))]);
  const blocks = [];
  let left = PHRASE;
  let last = previous;
  while (left > 0) {
    const fits = pool.filter((c) => total(c.lengths) <= left && sums.has(left - total(c.lengths)));
    const fresh = fits.filter((c) => c.name !== last);
    const safe = fresh.filter((c) => finishesWithoutRepeat(pool, sums, c, left));
    const options = [safe, fresh, fits].find((list) => list.length);
    const pick = options[Math.floor(rng() * options.length)];
    blocks.push(pick);
    left -= total(pick.lengths);
    last = pick.name;
  }
  return blocks;
}

function poolFor(mode, levels, phrase, phrases) {
  const wanted = mode === "build" ? [buildLevel(phrase, phrases)] : levels;
  const pool = COMBINATIONS.filter((c) => wanted.includes(c.level) && COMBINATION_LEVELS.includes(c.level));
  if (!pool.length) throw new Error("Choose at least one level for the song mix");
  return pool;
}

// The song: its blocks (phrase, start beat, name, level, lengths) and the move lengths one after another.
export function songMix({ seed, phrases, mode, levels }) {
  const rng = seededRandom(seed);
  const blocks = [];
  let at = 0;
  let previous = null;
  for (let phrase = 0; phrase < phrases; phrase += 1) {
    for (const c of fillPhrase(rng, poolFor(mode, levels, phrase, phrases), previous)) {
      blocks.push({ phrase, startBeat: at, name: c.name, level: c.level, lengths: c.lengths });
      at += total(c.lengths);
      previous = c.name;
    }
  }
  return { blocks, lengths: blocks.flatMap((b) => b.lengths), phrases };
}

// One line per phrase for the setup's list: "Phrase 3 · 6 + 2 (beginner), then 8 + 6 + 6 + 4 (intermediate)".
export function setlistRows(mix) {
  return Array.from({ length: mix.phrases }, (_, phrase) => "Phrase " + (phrase + 1) + " · " + mix.blocks
    .filter((b) => b.phrase === phrase).map((b) => b.name + " (" + b.level + ")").join(", then "));
}

// The block sounding at `beat` and the one after it, for the practice screen.
export function blockAt(blocks, beat) {
  let index = 0;
  while (index + 1 < blocks.length && blocks[index + 1].startBeat <= beat) index += 1;
  return { now: blocks[index], next: blocks[index + 1] || null };
}
