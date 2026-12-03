/**
 * Tests that the service worker precaches the app and that it then runs offline.
 * Needs the prod build: sw.js isn't emitted by the dev server.
 *
 * @author Kondred
 * @license Apache-2.0
 */

const utils = require("./browserUtils.js");

// ChromeDriver's network condition keys are snake_case
const network = offline => ({offline, latency: 0, download_throughput: 0, upload_throughput: 0}); // eslint-disable-line camelcase

module.exports = {
    before: browser => {
        browser
            .resizeWindow(1280, 800)
            .url(browser.launchUrl)
            .waitForElementNotPresent("#preloader", 10000)
            .timeoutsAsyncScript(60000);
    },

    "Service worker precaches the app": browser => {
        browser.executeAsync(function (done) {
            navigator.serviceWorker.ready
                .then(() => caches.keys())
                .then(keys => caches.open(keys.find(k => k.startsWith("cybercook-"))))
                .then(cache => cache.keys())
                .then(reqs => done(reqs.map(r => new URL(r.url).pathname)))
                .catch(err => done(String(err)));
        }, [], function ({value}) {
            const cached = Array.isArray(value) ? value : [];
            browser.assert.ok(Array.isArray(value), "cache opened: " + (Array.isArray(value) ? "yes" : JSON.stringify(value)));
            ["/index.html", "/manifest.webmanifest", "/assets/main.js", "/modules/Crypto.js"].forEach(path =>
                browser.assert.ok(cached.includes(path), path + " is precached"));
        });
    },

    "App loads and bakes offline": browser => {
        browser
            .network.setConditions(network(true))
            .refresh()
            .waitForElementNotPresent("#preloader", 10000)
            .click("#auto-bake-label");

        // MD5 lives in the Crypto module, which the worker only fetches on first use
        utils.loadRecipe(browser, "MD5", "abc", []);
        browser.waitForElementVisible("#stale-indicator", 5000);
        utils.bake(browser);
        // First bake after a reload spins up the worker and loads the module, so allow time
        browser.expect.element("#output-text .cm-content").text.to.equal("900150983cd24fb0d6963f7d28e17f72").before(10000);

        browser.network.setConditions(network(false));
    },

    after: browser => {
        browser.end();
    }
};
