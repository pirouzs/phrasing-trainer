// A full-window screen shared by dance mode (D-065) and the trainer's practice screen (D-067): a modal dialog with
// the page behind made inert, keys and buttons bound to actions, full screen, and on close everything undone and
// focus returned to the button that opened it. Key rules (from P3-13): modifier keys are ignored; a held key acts
// once (arrows may repeat); Space and Enter on a focused button are left to the button, so nothing acts twice; after
// a mouse click the dialog takes focus back, so the next Space goes to the screen, not to that button.

import { el } from "../dom.js";

export function createShell({ label, className, opener, say }) {
  const dialog = el("div", { class: className, role: "dialog", "aria-modal": "true", "aria-label": label, tabindex: "-1" });
  const cleanups = [];
  let behind = [];
  let isOpen = false;

  const shell = {
    dialog,
    isOpen: () => isOpen,
    onClose: (cleanup) => cleanups.push(cleanup),

    bind(actions, clicks) {
      clicks.forEach(([button, action]) => button.addEventListener("click", (event) => {
        action();
        if (event.detail > 0 && isOpen) dialog.focus();
      }));
      dialog.addEventListener("keydown", (event) => {
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        if (event.repeat && !event.key.startsWith("Arrow")) return;
        if (event.target instanceof HTMLButtonElement && (event.key === " " || event.key === "Enter")) return;
        const action = actions[event.key.length === 1 ? event.key.toLowerCase() : event.key];
        if (!action) return;
        event.preventDefault();
        action();
      });
    },

    toggleFull(report) {
      if (!dialog.requestFullscreen) {
        report("This browser cannot show the page full screen.");
        return;
      }
      const done = document.fullscreenElement ? document.exitFullscreen() : dialog.requestFullscreen();
      done.catch((error) => report("Full screen did not change: " + error.message));
    },

    open() {
      behind = [...document.body.children].filter((node) => !node.inert);
      behind.forEach((node) => { node.inert = true; });
      document.body.append(dialog);
      isOpen = true;
      dialog.focus();
    },

    close() {
      if (!isOpen) return;
      isOpen = false;
      try {
        cleanups.forEach((cleanup) => cleanup());
      } finally {  // a failing cleanup must never leave the page inert behind a dead dialog
        if (document.fullscreenElement) {
          document.exitFullscreen().catch((error) => say("Full screen did not end: " + error.message));
        }
        behind.forEach((node) => { node.inert = false; });
        dialog.remove();
        opener.focus();
      }
    },
  };
  return shell;
}
