/**
 * Tests for the single-pane layout used on narrow screens.
 *
 * @author Kondred
 * @license Apache-2.0
 */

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

    "Wide screens get the columns back": browser => {
        browser
            .resizeWindow(1280, 800)
            .waitForElementPresent(".gutter", 2000);

        browser.expect.elements(".gutter").count.to.equal(3);
        browser.expect.element("#mobile-nav").to.not.be.visible;
        browser.expect.element("#operations").to.be.visible;
        browser.expect.element("#output").to.be.visible;
    },

    after: browser => {
        browser.end();
    }
};
