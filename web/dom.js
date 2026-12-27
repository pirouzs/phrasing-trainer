// DOM helpers: every node is made with createElement and every text with text nodes or textContent, so record text
// is never parsed as HTML (SEC-10; Phase 2 security review #7). The view model's inline marks are **bold** and
// `code`; they become <strong> and <code> elements, and anything else stays plain text.

const REFUSED_ATTRIBUTES = new Set(["src", "href", "style", "action", "formaction"]);

export function el(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (REFUSED_ATTRIBUTES.has(name) || /^on/i.test(name)) {
      throw new Error("refused attribute " + name);
    }
    if (name === "text") {
      node.textContent = value;
    } else if (name === "listeners") {
      for (const [event, handler] of Object.entries(value)) node.addEventListener(event, handler);
    } else if (value === true) {
      node.setAttribute(name, "");
    } else if (value !== false && value !== null && value !== undefined) {
      node.setAttribute(name, String(value));
    }
  }
  append(node, children);
  return node;
}

export function append(node, children) {
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(typeof child === "string" || typeof child === "number" ? String(child) : child);
  }
  return node;
}

export function clear(node) {
  node.replaceChildren();
  return node;
}

const MARKS = /\*\*(.+?)\*\*|`([^`]+)`/g;

export function inline(value) {
  const text = String(value);
  const out = [];
  let last = 0;
  for (const match of text.matchAll(MARKS)) {
    if (match.index > last) out.push(text.slice(last, match.index));
    out.push(match[1] !== undefined ? el("strong", {}, inline(match[1])) : el("code", { text: match[2] }));
    last = match.index + match[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function bulletItems(items) {
  return items.map((item) => {
    if (typeof item === "string") return el("li", {}, inline(item));
    const list = el(item.numbered ? "ol" : "ul", {}, item.items.map((child) => el("li", {}, inline(child))));
    return el("li", {}, inline(item.text), list);
  });
}

function table(block) {
  const head = el("thead", {}, el("tr", {}, block.columns.map((c) => el("th", { scope: "col" }, inline(c)))));
  const body = el("tbody", {}, block.rows.map((row) => el("tr", {}, row.map((cell) => el("td", {}, inline(cell))))));
  return el("div", { class: "table-wrap" }, el("table", {}, head, body));
}

export function renderBlock(block) {
  switch (block.kind) {
    case "heading":
      return el("h" + Math.min(block.level + 1, 6), {}, inline(block.text));
    case "paragraph":
      return el("p", {}, inline(block.text));
    case "bullets":
      return el("ul", {}, bulletItems(block.items));
    case "table":
      return table(block);
    default:
      return el("p", { text: "(a part of the page this version cannot show)" });
  }
}

export function renderBlocks(blocks) {
  return blocks.map(renderBlock);
}

export function clock(seconds) {
  if (typeof seconds !== "number" || !Number.isFinite(seconds)) return "-";
  const minutes = Math.floor(seconds / 60);
  return minutes + ":" + (seconds - minutes * 60).toFixed(2).padStart(5, "0");
}
