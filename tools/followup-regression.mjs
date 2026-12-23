// Run each check from the app root in a fresh Playwright browser context.
import assert from "node:assert/strict";

export const checks = {
  async N07(page) {
    const peer = await page.context().newPage();
    await peer.goto(page.url());
    await page.locator("#mission-mode").click();
    for (let n = 0; n < 8 && await page.locator("#step").isEnabled(); n++) await page.locator("#step").click();
    await page.getByRole("button",{name:/DNS 조회 문제 해결/}).click();
    await page.locator("#resolution").waitFor();
    await peer.bringToFront();
    await peer.waitForTimeout(260);
    assert.match(await peer.locator("#saved-progress").textContent(), /1 \/ 42/);
    assert.ok(await peer.locator("#clear-progress").isEnabled());
  },
};
