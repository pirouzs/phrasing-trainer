// The phone app's page (D-068): the phrasing trainer on its own, for "Add to Home Screen" on a phone. It registers
// the service worker (sw.js) that keeps every file for offline use. Nothing is sent anywhere; the trainer's settings
// stay in this browser on this device.

import { renderTrainer } from "./views/trainer.js";

const message = document.getElementById("message");

const app = {
  say(text) {
    message.textContent = text || "";
  },
  async run(action) {
    try {
      app.say("");
      await action();
    } catch (error) {
      app.say("Not done: " + (error && error.message ? error.message : "something went wrong"));
    }
  },
};

const offline = document.getElementById("offline");

// Registers the service worker, says when every file is kept, and looks for a new version when the app comes back
// to the front (an iPhone often resumes the app without reloading it).
function keepOffline() {
  if (!("serviceWorker" in navigator)) {
    offline.textContent = "This browser cannot keep the app for offline use.";
    return;
  }
  navigator.serviceWorker.register("sw.js").then((registration) => {
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") registration.update().catch(() => {});  // offline: nothing to do
    });
  }).catch((error) => { offline.textContent = "Offline use is not available: " + error.message; });
  navigator.serviceWorker.ready.then(() => { offline.textContent = "Ready for offline use."; });
}

renderTrainer(document.getElementById("view"), app);
keepOffline();
