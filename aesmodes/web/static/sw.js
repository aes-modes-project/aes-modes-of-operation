/* sw.js - lets the installed app open offline.
   Served from the site root (tools/build_site.py copies it there; the local server has a
   /sw.js route). Strategy: pages and code are fetched from the network when possible and
   kept in a cache as a fallback; nothing is sent anywhere, and API calls are never cached. */
"use strict";

const CACHE = "aes-modes-v1";
const CORE = ["./", "static/css/style.css", "static/icons/logo.svg", "static/manifest.webmanifest"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin || url.pathname.includes("/api/")) return;
  e.respondWith(
    fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then((hit) => hit || caches.match("./")))
  );
});
