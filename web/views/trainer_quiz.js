// The phrasing trainer's quiz (D-066, D-067): work out the counts in your head, no music. Two kinds of question take
// turns: "where does my next move start?" and "which moves fill the gap to the next phrase?". The phrase strip
// shows the starting count; after an answer the choices lock, the moves are drawn on the strip, and the answer is
// explained with the pair rule. Right or not is said in words with ✓ / ✗. A score and a streak live only on the
// page; nothing is recorded. Difficulty: one move, or up to three moves.

import { el } from "../dom.js";
import { PHRASE, barsFrom, fillQuiz, landQuiz, quizExplain, seededRandom } from "./phrase_math.js";
import { buildStrip } from "./trainer_strip.js";

const DIFFICULTY = [{ id: "1", label: "One move", maxMoves: 1 }, { id: "3", label: "Up to three moves", maxMoves: 3 }];

function difficultyChoice() {
  const radios = DIFFICULTY.map((d, i) => el("input", { type: "radio", name: "quiz-difficulty", value: d.id,
    checked: i === DIFFICULTY.length - 1 }));
  const node = el("fieldset", { class: "quiz-difficulty" }, el("legend", { text: "Difficulty" }),
    DIFFICULTY.map((d, i) => el("label", {}, radios[i], " " + d.label)));
  const maxMoves = () => DIFFICULTY[radios.findIndex((r) => r.checked)].maxMoves;
  return { radios, node, maxMoves };
}

function showAnswer(strip, quiz) {
  strip.setBars(barsFrom(quiz.start, quiz.moves));
  strip.setPlace(quiz.end !== undefined && quiz.end < PHRASE ? quiz.end : null, null, null);
}

export function renderQuiz(panel) {
  const rng = seededRandom(Date.now());
  const score = { right: 0, asked: 0, streak: 0 };
  let turn = 0;
  const difficulty = difficultyChoice();
  const question = el("p", { "data-trainer": "question", class: "quiz-question", tabindex: "-1" });
  const strip = buildStrip();
  const choices = el("div", { class: "quiz-choices", role: "group", "aria-label": "Answers" });
  const verdict = el("p", { "data-trainer": "verdict", "aria-live": "polite", class: "quiz-verdict" });
  const explain = el("p", { "data-trainer": "explain", class: "quiz-explain" });
  const tally = el("p", { "data-trainer": "score" });
  const next = el("button", { type: "button", class: "quiz-next", text: "Next question" });

  function answer(quiz, i, buttons) {
    const isRight = i === quiz.answer;
    score.asked += 1;
    score.right += isRight ? 1 : 0;
    score.streak = isRight ? score.streak + 1 : 0;
    buttons.forEach((button) => { button.disabled = true; });
    buttons[i].textContent = quiz.choices[i] + " (your answer)";
    if (!isRight) buttons[quiz.answer].textContent = quiz.choices[quiz.answer] + " ✓ (the answer)";
    verdict.textContent = isRight ? "✓ Right: " + quiz.choices[i] + "." : "✗ Not quite. The answer is "
      + quiz.choices[quiz.answer] + ".";
    explain.textContent = quizExplain(quiz);
    tally.textContent = "Score: " + score.right + " of " + score.asked + " right · " + score.streak + " in a row.";
    showAnswer(strip, quiz);
    next.focus();
  }

  function ask() {
    const maxMoves = difficulty.maxMoves();
    const quiz = turn % 2 === 0 ? landQuiz(rng, { maxMoves }) : fillQuiz(rng, { maxMoves });
    turn += 1;
    question.textContent = quiz.question;
    verdict.textContent = "";
    explain.textContent = "";
    strip.setBars([]);
    strip.setPlace(quiz.start, null, null);
    const buttons = quiz.choices.map((text, i) => el("button", { type: "button", text, "data-choice": String(i) }));
    buttons.forEach((button, i) => button.addEventListener("click", () => answer(quiz, i, buttons)));
    choices.replaceChildren(...buttons);
  }

  next.addEventListener("click", () => {
    ask();
    question.focus();
  });
  difficulty.radios.forEach((radio) => radio.addEventListener("change", ask));
  tally.textContent = "Score: 0 of 0 right · 0 in a row.";
  panel.replaceChildren(el("h3", { text: "Quiz" }), difficulty.node, question, strip.node, choices, verdict, explain,
    tally, next);
  ask();
}
