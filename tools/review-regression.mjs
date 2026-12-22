// Run each check with a fresh Playwright page at the app root.
import assert from "node:assert/strict";

export const checks = {
  async R05(page) {
    await page.locator("#mission-mode").click();
    for (let i = 0; i < 8 && await page.locator("#step").isEnabled(); i++) await page.locator("#step").click();
    await page.getByRole("button", { name: /DNS 조회 문제 해결/ }).click();
    await page.locator("#resolution").waitFor({ timeout: 30000 });
    const erase = page.locator("#clear-progress");
    await erase.click();
    const dialog = page.locator("dialog[open]");
    assert.ok(await dialog.isVisible(), "전체 삭제 확인");
    assert.equal(await dialog.locator("button:focus").innerText(), "취소");
    await page.keyboard.press("Escape");
    await page.reload();
    assert.match(await page.locator("#saved-progress").innerText(), /1 \/ 42/);
    await erase.click();
    await dialog.getByRole("button", { name: "전체 삭제" }).click();
    assert.ok(await erase.isDisabled(), "삭제할 항목이 남지 않음");
  },
};
