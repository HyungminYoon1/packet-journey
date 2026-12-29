// Run each check on a freshly loaded app in an isolated Playwright context.
import assert from "node:assert/strict";

export const checks = {
  async K09(page) {
    await page.click("#mission-mode");
    await page.click("#step");
    await page.click("#step");
    await page.click("#hint");
    const read = () => page.locator("#step-count,#case-points,#hint-text,#trace,#action-instruction").allTextContents();
    const previous = await read();
    await page.click("#free-mode");
    await page.click("#step");
    await page.click("#mission-mode");
    assert.deepEqual(await read(),previous);
    assert.ok(await page.isVisible("#hint-text"));
    assert.ok(await page.isDisabled("#hint"));
    assert.ok(await page.locator(".action-option").first().isEnabled());
    await page.click("#free-mode");
    await page.click("#mission-mode");
    assert.equal(await page.innerText("#case-points"),"80 PT");
  },
  async J06(page) {
    await page.click("#mission-mode");
    await page.click("#step");
    await page.click("#step");
    await page.click("#hint");
    await page.click("#case-list .case-button.selected");
    assert.equal(await page.innerText("#step-count"), "02 / 02");
    assert.equal(await page.innerText("#case-points"), "80 PT");
    assert.ok(await page.isVisible("#hint-text"));
    await page.locator("#case-list .case-button").nth(1).click();
    assert.equal(await page.innerText("#case-points"), "100 PT");
    assert.ok(await page.isHidden("#hint-text"));
  },
  async H07(page) {
    await page.click("#mission-mode");
    await page.click("#step");
    await page.click("#step");
    await page.click("#hint");
    const details = () => page.locator("#step-count, #case-points, #hint, #hint-text").allTextContents();
    const investigation = await details();
    await page.click("#mission-mode");
    assert.deepEqual(await details(), investigation);
    assert(await page.isVisible("#hint-text"));
    await page.click("#operation-mode");
    await page.click("#operation-choices button");
    if (await page.isEnabled("#play") && /정지|멈춤/.test(await page.innerText("#play"))) await page.click("#play");
    const log = () => page.locator("#operation-budget, #operation-timeline").allTextContents();
    const history = await log();
    await page.click("#operation-mode");
    assert.deepEqual(await log(), history);
    await page.click("#new-operation");
    assert.notDeepEqual(await log(), history);
  },
};
