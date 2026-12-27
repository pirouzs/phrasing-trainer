// The phone app's service worker (D-068): keeps every file of this version for offline use.
// Built by app/tools/build_pwa.py; a new version replaces the old files on the next visit.
const VERSION = "c598b287ba38d521";
const FILES = [
  "./",
  "icons/icon-180.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "index.html",
  "manifest.webmanifest",
  "web/dom.js",
  "web/pwa.css",
  "web/pwa_app.js",
  "web/style.css",
  "web/trainer.css",
  "web/views/dialog_shell.js",
  "web/views/phrase_math.js",
  "web/views/song_mix.js",
  "web/views/trainer.js",
  "web/views/trainer_audio.js",
  "web/views/trainer_quiz.js",
  "web/views/trainer_screen.js",
  "web/views/trainer_settings.js",
  "web/views/trainer_setup.js",
  "web/views/trainer_song.js",
  "web/views/trainer_strip.js"
];
const CACHE = "phrasing-trainer-" + VERSION;

self.addEventListener("install", (event) => {
  // "reload": fetch every file fresh, never an older copy from the browser's own cache
  const fresh = FILES.map((file) => new Request(file, { cache: "reload" }));
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(fresh)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((key) => key.startsWith("phrasing-trainer-") && key !== CACHE)
      .map((key) => caches.delete(key))))
    .then(() => self.clients.claim()));
});

async function answer(request) {
  const cache = await caches.open(CACHE);  // only this app's files of this version
  const kept = await cache.match(request, { ignoreSearch: true });
  if (kept) return kept;
  if (request.mode === "navigate") {
    const page = await cache.match("./");
    if (page) return page;
  }
  return fetch(request);
}

self.addEventListener("fetch", (event) => {
  if (event.request.method === "GET") event.respondWith(answer(event.request));
});
