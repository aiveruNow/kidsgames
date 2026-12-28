const CACHE = "regnespil-v3.1.5";

// Listen over filer der gemmes til offline laves af tools\build-precache.mjs (kører i opdater.ps1)
importScripts("precache.js");
const FILES = self.PRECACHE;

// Forsiden spørger, hvor mange filer der skal gemmes, så den kan vise offline-status
self.addEventListener("message", (event) => {
  if (event.data === "antal" && event.ports[0]) event.ports[0].postMessage(FILES.length);
});

// Vent kun på appens filer. Lyd hentes i baggrunden, når menuen er klar.
const audio = FILES.filter(f => f.endsWith(".mp3"));
async function fill(cache, files, count) {
  const queue = files.values();
  async function worker() {
    for (const file of queue) {
      try { await cache.add(new Request(file, {cache:"reload", priority:"low"})); }
      catch { /* En manglende fil må ikke stoppe resten. */ }
    }
  }
  await Promise.all(Array.from({length:count}, worker));
}
self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await fill(cache, FILES.filter(f => !f.endsWith(".mp3")), 6);
    for (const path of ["index.html","menu.html","app/menu.js","shared/topbar.js","app/settings.js","app/menu.css"]) {
      if (!await cache.match(path)) throw new Error("Mangler " + path);
    }
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));

let download;
async function saveAudio() {
  const cache = await caches.open(CACHE);
  const known = new Set((await cache.keys()).map(req => req.url));
  const pending = audio.filter(f => !known.has(new URL(f, self.location.href).href));
  await fill(cache, pending, 3);
  // Behold tidligere offlinefiler indtil den nye cache er komplet.
  if ((await cache.keys()).length < FILES.length) return;
  if (self.registration.active?.state !== "activated") return;
  const keys = await caches.keys();
  const older = keys.slice(0, Math.max(0, keys.indexOf(CACHE))).filter(k => /^regnespil-v/.test(k));
  for (const key of older) await caches.delete(key);
}
self.addEventListener("message", event => {
  if (event.data !== "gem-lyd") return;
  if (!download) download = saveAudio().finally(() => { download = null; });
  event.waitUntil(download);
});

// Cache først, så spillene virker uden net. Eksterne kald (oplæsning) går direkte til nettet.
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  // Fetch-handler: kald der eksplicit springer cache over (fx tjek af ny version) går direkte til nettet
  if (req.cache === "no-store" || req.cache === "reload") return;
  event.respondWith(
    caches.match(req, { cacheName: CACHE, ignoreSearch: true })
      .then(hit => hit || (/\.mp3$/.test(new URL(req.url).pathname) ? caches.match(req, {ignoreSearch:true}) : null))
      .then((hit) => (hit && req.headers.has("range") ? rangeResponse(hit, req) : hit || fetch(req)))
      .catch(() => (req.mode === "navigate" ? caches.match("index.html", {cacheName:CACHE}) : Response.error()))
  );
});

// Safari afspiller kun lyd fra cachen, hvis serveren svarer på Range-forespørgsler (206)
async function rangeResponse(hit, req) {
  const buffer = await hit.arrayBuffer();
  const match = /bytes=(\d*)-(\d*)/.exec(req.headers.get("range"));
  const start = match && match[1] ? Number(match[1]) : 0;
  const end = match && match[2] ? Math.min(Number(match[2]), buffer.byteLength - 1) : buffer.byteLength - 1;
  if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${buffer.byteLength}` } });
  return new Response(buffer.slice(start, end + 1), {
    status: 206,
    headers: {
      "Content-Type": hit.headers.get("Content-Type") || "audio/mpeg",
      "Content-Range": `bytes ${start}-${end}/${buffer.byteLength}`,
      "Content-Length": String(end - start + 1)
    }
  });
}
