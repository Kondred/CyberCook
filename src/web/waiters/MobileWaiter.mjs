/**
 * @author Kondred
 * @license Apache-2.0
 */

import { readQRCode } from "../utils/qrScan.mjs";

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

        // Input from a QR code: the phone's photo picker offers the camera as well as saved images
        const qrFile = document.getElementById("qr-file");
        document.getElementById("btn-scan-qr").addEventListener("click", () => qrFile.click());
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
     * Handler for a photo picked to read a QR code from.
     * Puts the code's text in the active Input tab.
     *
     * @param {Event} e
     */
    async qrFileChange(e) {
        const file = e.target.files[0];
        if (!file) return;

        let text;
        try {
            text = await readQRCode(file);
        } catch (err) {
            this.app.alert("Couldn't open that image.", 4000);
            return;
        } finally {
            // Lets the same photo be picked again
            e.target.value = "";
        }

        if (text === null) {
            this.app.alert("No QR code found. Try a closer, sharper photo.", 4000);
            return;
        }
        this.app.setInput(text);
        this.show("input");
    }

}

export default MobileWaiter;
