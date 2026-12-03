const ASSETS = ["907.js","assets/02aafe15b98928fdaa38.ttf","assets/bce9368f7b3908f34d31.ico","assets/fonts/Roboto72White.fnt","assets/fonts/Roboto72White.png","assets/fonts/RobotoBlack72White.fnt","assets/fonts/RobotoBlack72White.png","assets/fonts/RobotoMono72White.fnt","assets/fonts/RobotoMono72White.png","assets/fonts/RobotoSlab72White.fnt","assets/fonts/RobotoSlab72White.png","assets/forge/prime.worker.min.js","assets/main.css","assets/main.js","images/cook_male-32x32.png","images/cybercook-256x256.png","images/cybercook-icon-256x256.png","images/cybercook-icon-512x512.png","images/file-128x128.png","index.html","manifest.webmanifest","modules/Bletchley.js","modules/Charts.js","modules/Ciphers.js","modules/Code.js","modules/Compression.js","modules/Crypto.js","modules/Diff.js","modules/Encodings.js","modules/File.js","modules/Handlebars.js","modules/Hashing.js","modules/Image.js","modules/Jq.js","modules/OCR.js","modules/PGP.js","modules/Protobuf.js","modules/PublicKey.js","modules/Regex.js","modules/Serialise.js","modules/Shellcode.js","modules/URL.js","modules/UserAgent.js","modules/Yara.js"];
const CACHE = "cybercook-7f40337820afccfc";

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
