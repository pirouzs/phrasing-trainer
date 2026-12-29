// The phrase strip (D-067): one row of 32 counts in four groups of eight, with no digits in the cells (too small at
// 2 m; the big count gives the number). Each move is one bar drawn as pair segments with its length written under
// it; a bar cut by the phrase edge ends with "…" and its tail starts the next phrase as "…6". A playhead ▲ marks
// the beat. Used by the setup preview, the practice screen and the quiz. Bars are placed with data attributes and
// CSS grid rules (the page refuses inline styles). Hidden from screen readers; the words elsewhere say the same.

import { el } from "../dom.js";
import { EIGHT, PHRASE } from "./phrase_math.js";

function setFlag(node, name, on) {
  if (on && !node.hasAttribute(name)) node.setAttribute(name, "");
  else if (!on && node.hasAttribute(name)) node.removeAttribute(name);
}

function setAttr(node, name, value) {
  if (node.getAttribute(name) !== value) node.setAttribute(name, value);
}

function barNode(bar, i) {
  const segments = [];
  for (let k = 0; k < bar.span; k += 2) segments.push(el("span", { class: "seg", "data-w": String(Math.min(2, bar.span - k)) }));
  const label = (bar.tail ? "…" : "") + bar.length + (bar.cutEnd ? "…" : "");
  return el("div", {
    class: "bar", "data-bar": "", "data-col": String(bar.start + 1), "data-span": String(bar.span),
    "data-move": String(bar.moveStart), "data-alt": (bar.ordinal ?? i) % 2 === 1, "data-tail": bar.tail,
    "data-cut-end": bar.cutEnd,
  }, el("span", { class: "bar-segs" }, segments), el("span", { class: "bar-label", text: label }));
}

export function buildStrip() {
  const eights = Array.from({ length: PHRASE / EIGHT }, (_, e) =>
    el("div", { class: "strip-eight", "data-eight": String(e + 1), text: "eight " + (e + 1) }));
  const bars = el("div", { class: "strip-bars" });
  const cells = Array.from({ length: PHRASE }, (_, i) =>
    el("div", { class: "strip-cell", "data-cell": String(i + 1), "data-eight-start": i % EIGHT === 0 }));
  const node = el("div", { class: "strip", "data-strip": "", "aria-hidden": "true" },
    el("div", { class: "strip-eights" }, eights), bars, el("div", { class: "strip-cells" }, cells));
  return {
    node,
    // The bars of one phrase (phraseBars from phrase_math.js).
    setBars(list) {
      bars.replaceChildren(...list.map(barNode));
    },
    // The beat's place: `offset` 0-31 in the phrase or null; the start beats of the move now and the next move.
    // Without `playhead` only the current eight is lit, not the exact count.
    setPlace(offset, nowStart, nextStart, playhead = true) {
      cells.forEach((cell, i) => {
        const isNow = playhead && i === offset;
        setFlag(cell, "data-now", isNow);
        if (cell.textContent !== (isNow ? "▲" : "")) cell.textContent = isNow ? "▲" : "";
      });
      eights.forEach((eight, e) => setFlag(eight, "data-current", offset !== null && Math.floor(offset / EIGHT) === e));
      for (const bar of bars.children) {
        const start = Number(bar.dataset.move);
        let state = "later";
        if (start === nowStart) state = "now";
        else if (start === nextStart) state = "next";
        else if (nowStart !== null && start < nowStart) state = "past";
        setAttr(bar, "data-state", state);
      }
    },
  };
}
