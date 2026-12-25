// Run each check on a freshly loaded app in an isolated Playwright context.
import assert from "node:assert/strict";

export const checks = {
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
