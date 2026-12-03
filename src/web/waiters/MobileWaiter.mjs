/**
 * @author Kondred
 * @license Apache-2.0
 */

import { readQRCode, startQRScanner } from "../utils/qrScan.mjs";

// Below this width the desktop columns no longer fit: their minimum widths are
// 240 + 310 + 450px plus two 4px gutters (see App.initialiseSplitter).
const MOBILE_QUERY = "(max-width: 1007px)";

/**
 * Waiter to handle the single-pane layout used on phones and other narrow screens:
 * one pane at a time with a tab bar, tap-to-add operations and no Split.js gutters.
 */
class MobileWaiter {

    /**
     * MobileWaiter constructor.
     *
     * @param {App} app - The main view object for CyberChef.
     * @param {Manager} manager - The CyberChef event manager.
     */
    constructor(app, manager) {
        this.app = app;
        this.manager = manager;
        this.query = window.matchMedia(MOBILE_QUERY);
        this.reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
        this.pane = "input";
    }


    /**
     * Whether the single-pane layout is in use.
     *
     * @returns {boolean}
     */
    get active() {
        return this.query.matches;
    }


    /**
     * Sets up the mobile-only controls and applies the layout for the current width.
     */
    setup() {
        document.getElementById("mobile-nav").addEventListener("click", e => {
            const tab = e.target.closest("[data-pane]");
            if (tab) this.show(tab.dataset.pane);
        });

        // Operations and Recipe are never on screen together, so dragging and
        // double-clicking are replaced by a single tap
        document.getElementById("operations").addEventListener("click", e => {
            if (this.active && e.target.matches(".op-list li.operation")) {
                this.manager.recipe.addOperation(e.target.textContent);
            }
        });

        document.getElementById("rec-list").addEventListener("click", e => {
            const button = e.target.closest(".remove-op");
            if (!button) return;
            button.closest("li.operation").remove();
            this.manager.recipe.opRemove(e);
        });

        // Baking is started from the Recipe pane, but the result is in the Output pane
        ["bake", "step"].forEach(id => {
            document.getElementById(id).addEventListener("click", () => {
                if (this.active) this.show("output");
            });
        });

        // Input from a QR code: scanned live with the camera, or read from a photo or screenshot
        const qrFile = document.getElementById("qr-file"),
            qrScanner = document.getElementById("qr-scanner");
        document.getElementById("btn-scan-qr").addEventListener("click", this.openQRScanner.bind(this));
        document.getElementById("qr-photo").addEventListener("click", () => qrFile.click());
        document.getElementById("qr-cancel").addEventListener("click", () => qrScanner.close());
        qrFile.addEventListener("change", this.qrFileChange.bind(this));

        window.addEventListener("statechange", this.updateRecipeCount.bind(this));
        document.addEventListener("apploaded", () => {
            this.updateRecipeCount();
            // A shared link carries a recipe: open on its result
            if (this.app.getRecipeConfig().length) this.show("output");
        });

        // Installed on an iPhone's Home Screen: the banner has to clear the
        // system's blur under the status bar (see _mobile.css)
        document.body.classList.toggle("ios-standalone", navigator.standalone === true);

        this.query.addEventListener("change", () => {
            this.applyLayout();
            this.app.initialiseSplitter();
        });
        this.applyLayout();
    }


    /**
     * Switches the page between the desktop and single-pane layouts to match the screen width.
     */
    applyLayout() {
        document.body.classList.toggle("mobile-layout", this.active);
        this.show(this.pane);
    }


    /**
     * Shows one pane in the single-pane layout.
     *
     * @param {string} pane - "operations", "recipe", "input" or "output"
     */
    show(pane) {
        this.pane = pane;
        document.body.dataset.mobilePane = pane;
        document.querySelectorAll("#mobile-nav [data-pane]").forEach(tab => {
            tab.setAttribute("aria-selected", tab.dataset.pane === pane);
        });

        // Controls and tab bars measured while their pane was hidden came out zero-sized
        this.app.adjustComponentSizes();
    }


    /**
     * Shows the number of operations in the recipe on the Recipe tab, so that adding
     * one from the Operations pane gives visible feedback.
     */
    updateRecipeCount() {
        const badge = document.getElementById("mobile-recipe-count"),
            count = document.querySelectorAll("#rec-list li.operation").length;

        if (count > Number(badge.textContent) && this.active && !this.reduceMotion.matches) {
            badge.animate([{transform: "scale(1)"}, {transform: "scale(1.35)"}, {transform: "scale(1)"}],
                {duration: 200, easing: "ease-out"});
        }
        badge.textContent = count;
        badge.hidden = count === 0;
    }


    /**
     * Opens the QR scanner and starts the camera. Closing the scanner, by finding a
     * code, Cancel or Escape, releases the camera.
     */
    async openQRScanner() {
        const dialog = document.getElementById("qr-scanner"),
            status = document.getElementById("qr-status");

        status.textContent = "Point the camera at a QR code";
        dialog.showModal();

        let stop;
        try {
            stop = await startQRScanner(document.getElementById("qr-video"), text => {
                navigator.vibrate?.(30);
                this.useQRText(text);
            });
        } catch (err) {
            // No camera, permission refused, or not a secure context: the Photo button still works
            status.textContent = "The camera isn't available. Use Photo to pick a picture of the code.";
            return;
        }

        // Closed while the camera was starting
        if (!dialog.open) return stop();
        dialog.addEventListener("close", stop, { once: true });
    }


    /**
     * Puts the text of a scanned QR code in the active Input tab and shows it.
     *
     * @param {string} text
     */
    useQRText(text) {
        document.getElementById("qr-scanner").close();
        this.app.setInput(text);
        this.show("input");
    }


    /**
     * Handler for a photo picked to read a QR code from.
     *
     * @param {Event} e
     */
    async qrFileChange(e) {
        const file = e.target.files[0];
        if (!file) return;

        // The scanner sits above the page, so speak in it rather than in a snackbar underneath
        const dialog = document.getElementById("qr-scanner"),
            tell = msg => dialog.open ? document.getElementById("qr-status").textContent = msg : this.app.alert(msg, 4000);

        let text;
        try {
            text = await readQRCode(file);
        } catch (err) {
            tell("Couldn't open that image.");
            return;
        } finally {
            // Lets the same photo be picked again
            e.target.value = "";
        }

        if (text === null) {
            tell("No QR code found. Try a closer, sharper photo.");
            return;
        }
        this.useQRText(text);
    }

}

export default MobileWaiter;
