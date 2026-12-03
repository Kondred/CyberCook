/**
 * Tests for the single-pane layout used on narrow screens.
 *
 * @author Kondred
 * @license Apache-2.0
 */

const fs = require("fs");
const os = require("os");
const path = require("path");
const qr = require("qr-image");

/**
 * Writes a QR code holding text to a temporary PNG.
 *
 * @param {string} text
 * @returns {string} The PNG's path
 */
function qrImage(text) {
    const file = path.join(os.tmpdir(), "cybercook-qr-test.png");
    fs.writeFileSync(file, qr.imageSync(text, {type: "png"}));
    return file;
}

/**
 * Picks a photo in the QR button's file input, which is hidden and so has to be
 * shown for the WebDriver to type into it.
 *
 * @param {Browser} browser - Nightwatch client
 * @param {string} file - Path to the image
 */
function pickQRPhoto(browser, file) {
    browser.execute(function () {
        document.getElementById("qr-file").style.display = "block";
    });
    browser.setValue("#qr-file", file);
    browser.execute(function () {
        document.getElementById("qr-file").style.display = "none";
    });
}

module.exports = {
    before: browser => {
        browser
            .resizeWindow(400, 850)
            .url(browser.launchUrl)
            .useCss()
            .waitForElementNotPresent("#preloader", 10000);
    },

    "Narrow screens show one pane at a time": browser => {
        browser.assert.hasClass("body", "mobile-layout");
        browser.expect.elements(".gutter").count.to.equal(0);
        browser.expect.element("#mobile-nav").to.be.visible;
        browser.expect.element("#input-text").to.be.visible;
        browser.expect.element("#operations").to.not.be.visible;
        browser.expect.element("#recipe").to.not.be.visible;
        browser.expect.element("#output").to.not.be.visible;
    },

    "Tapping an operation adds it to the recipe": browser => {
        browser
            .click("#mobile-nav [data-pane=operations]")
            .waitForElementVisible("#search")
            .setValue("#search", "To Base64")
            .waitForElementVisible("#search-results li.operation")
            .click("#search-results li.operation");

        browser.expect.element("#mobile-recipe-count").text.to.equal("1");
        browser.expect.element(".popover").to.not.be.present;

        browser.click("#mobile-nav [data-pane=recipe]");
        browser.expect.element("#rec-list li.operation .op-title").text.to.equal("To Base64");
    },

    "Baking switches to the output": browser => {
        browser
            .click("#auto-bake-label")
            .execute(function () {
                window.app.setInput("abc");
            })
            .click("#bake");

        browser.assert.attributeEquals("body", "data-mobile-pane", "output");
        browser.expect.element("#output-text .cm-content").text.to.equal("YWJj").before(5000);
    },

    "Remove button takes an operation out of the recipe": browser => {
        browser
            .click("#mobile-nav [data-pane=recipe]")
            .click("#rec-list .remove-op");

        browser.expect.element("#rec-list li.operation").to.not.be.present;
        browser.expect.element("#mobile-recipe-count").to.not.be.visible;
    },

    "Tab moves through the tab bar": browser => {
        // Opening About / Support binds its arrow-key handler to [role=tab], which
        // used to catch these buttons too and swallow every key, Tab included
        browser
            .click("#support")
            .waitForElementVisible("#support-modal", 2000)
            .click("#support-modal .modal-footer > :first-child")
            .waitForElementNotVisible("#support-modal", 2000);

        browser.sendKeys("#mobile-nav [data-pane=operations]", browser.Keys.TAB);
        browser.execute(function () {
            return document.activeElement.dataset.pane;
        }, [], function ({value}) {
            browser.assert.equal(value, "recipe", "focus moved on to the Recipe tab");
        });
    },

    "A photo of a QR code becomes the input": browser => {
        browser.click("#mobile-nav [data-pane=input]");
        browser.expect.element("#btn-scan-qr").to.be.visible;
        pickQRPhoto(browser, qrImage("CyberCook QR test"));

        browser.expect.element("#input-text .cm-content").text.to.equal("CyberCook QR test").before(5000);
        browser.assert.attributeEquals("body", "data-mobile-pane", "input");
    },

    "A photo without a QR code says so": browser => {
        pickQRPhoto(browser, path.resolve(__dirname, "../samples/files/TowelDay.jpeg"));

        browser.expect.element("#snackbar-container .snackbar-content").text.to.contain("No QR code found").before(5000);
        browser.expect.element("#input-text .cm-content").text.to.equal("CyberCook QR test");
    },

    "The camera scanner reads a QR code into the input": browser => {
        const qrDataUrl = "data:image/png;base64," + qr.imageSync("Scanned live", {type: "png"}).toString("base64");
        // A fake back camera: a canvas showing the code, streamed like a video
        browser.execute(function (src) {
            const img = new Image(), canvas = document.createElement("canvas");
            img.src = src;
            canvas.width = canvas.height = 400;
            const ctx = canvas.getContext("2d");
            setInterval(function () {
                ctx.fillStyle = "#fff";
                ctx.fillRect(0, 0, 400, 400);
                if (img.complete) ctx.drawImage(img, 50, 50, 300, 300);
            }, 50);
            window.fakeCamera = canvas.captureStream(10);
            navigator.mediaDevices.getUserMedia = async () => window.fakeCamera;
        }, [qrDataUrl]);

        browser
            .click("#mobile-nav [data-pane=input]")
            .click("#btn-scan-qr");

        browser.expect.element("#input-text .cm-content").text.to.equal("Scanned live").before(10000);
        browser.expect.element("#qr-scanner").to.not.be.visible;
        browser.execute(function () {
            return window.fakeCamera.getTracks().every(track => track.readyState === "ended");
        }, [], function ({value}) {
            browser.assert.ok(value, "camera released");
        });
    },

    "Without a camera, the scanner offers a photo instead": browser => {
        browser.execute(function () {
            navigator.mediaDevices.getUserMedia = async () => {
                throw new DOMException("Permission denied", "NotAllowedError");
            };
        });
        browser.click("#btn-scan-qr");
        browser.expect.element("#qr-status").text.to.contain("camera isn't available").before(5000);

        pickQRPhoto(browser, qrImage("From a photo"));
        browser.expect.element("#input-text .cm-content").text.to.equal("From a photo").before(5000);
        browser.expect.element("#qr-scanner").to.not.be.visible;
    },

    "Wide screens get the columns back": browser => {
        browser
            .resizeWindow(1280, 800)
            .waitForElementPresent(".gutter", 2000);

        browser.expect.elements(".gutter").count.to.equal(3);
        browser.expect.element("#mobile-nav").to.not.be.visible;
        browser.expect.element("#btn-scan-qr").to.not.be.visible;
        browser.expect.element("#operations").to.be.visible;
        browser.expect.element("#output").to.be.visible;
    },

    after: browser => {
        browser.end();
    }
};
