/**
 * Service worker that precaches the production build so the app works offline.
 * ASSETS (build files to cache) and CACHE (cache name, changes with every
 * build) are prepended to this file by serviceWorkerPlugin in Gruntfile.js.
 *
 * A new version waits until every tab of the old one is closed, so a running
 * page never mixes files from two builds.
 *
 * @author Kondred
 * @license Apache-2.0
 */

/* global ASSETS, CACHE */

// Caches are shared by the whole origin, which can hold several builds (branch
// previews live under /preview/<branch>/), so tag ours with our scope.
const SCOPE = self.registration.scope;
const CACHE_NAME = `${CACHE} ${SCOPE}`;

self.addEventListener("install", e => {
    // "reload" skips the HTTP cache so a stale file from the previous build can't sneak in
    e.waitUntil(caches.open(CACHE_NAME).then(cache =>
        cache.addAll(ASSETS.map(url => new Request(url, { cache: "reload" })))));
});

self.addEventListener("activate", e => {
    // Only touch caches of our own scope; names without one predate scoped caches.
    // Other apps may live on the same origin too (e.g. github.io).
    e.waitUntil(caches.keys().then(keys => Promise.all(keys
        .filter(key => key.startsWith("cybercook-") && key !== CACHE_NAME &&
            (key.endsWith(` ${SCOPE}`) || !key.includes(" ")))
        .map(key => caches.delete(key)))));
});

self.addEventListener("fetch", e => {
    const url = new URL(e.request.url);
    if (e.request.method !== "GET" || url.origin !== self.location.origin) return;

    // Match on path only: recipes live in the hash and options in the query string
    const path = url.pathname.endsWith("/") ? url.pathname + "index.html" : url.pathname;
    e.respondWith(caches.match(path, { cacheName: CACHE_NAME }).then(res => res || fetch(e.request)));
});
