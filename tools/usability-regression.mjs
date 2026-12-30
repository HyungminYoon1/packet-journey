// Run each check on a freshly loaded app in an isolated Playwright context.
import assert from "node:assert/strict";

export const checks = {
  async U08(page) {
    await page.click("#operation-hint");
    await page.locator("#operation-choices button").first().click();
    await page.waitForFunction(() => document.querySelector("#operation-budget").innerText.includes("조치 1 /"));
    const before = await page.innerText("#operation-budget");
    for (const id of ["variant","difficulty","operation-picker"]) {
      const field = page.locator("#"+id);
      const value = await field.inputValue();
      page.once("dialog", d=>d.dismiss());
      await field.selectOption({index:1});
      assert.equal(await field.inputValue(), value);
      assert.equal(await page.innerText("#operation-budget"), before);
      assert.equal(await page.innerText("#operation-hint"),"힌트 사용됨");
    }
    page.once("dialog", d=>d.accept());
    await page.selectOption("#variant","1");
    assert.match(await page.innerText("#operation-budget"), /조치 0 \//);
  },
  async U11(page) {
    await page.locator("#operation-hint").press("Enter");
    const focused = () => page.evaluate(() => document.activeElement.id);
    assert.equal(await focused(), "operation-hint-text");
    assert((await page.innerText("#operation-hint-text")).trim());
    await page.keyboard.press("Tab");
    assert(await page.locator("#operation-choices button").first().evaluate(el=>document.activeElement===el));
  },
  async S02(page) {
    await page.evaluate(()=>localStorage.setItem("packet-journey-achievements-v1",JSON.stringify({version:1,achievements:["case:dns"]})));
    await page.reload();
    const snapshot=()=>page.evaluate(()=>JSON.stringify(localStorage));
    const saved=await snapshot();
    for(const selector of ["#clear-progress"]) {
      const opener=page.locator(selector).first();
      for (const escape of [true,false]) {
        // Model touch activation without implicit focus on WebKit.
        await opener.evaluate(el=>{document.activeElement.blur();el.click();});
        const dialog=page.locator("dialog[open]");
        await dialog.waitFor();
        if (escape) await page.keyboard.press("Escape");
        else await dialog.getByRole("button",{name:"취소",exact:true}).click();
        await dialog.waitFor({state:"detached"});
        assert.equal(await opener.evaluate(el=>el===document.activeElement),true);
        assert.ok(await snapshot()===saved,"Cancellation must leave the stored result intact");
      }
    }
  },
  async R06(page) {
    const read = () => page.evaluate(() =>
      ["operation-budget","case-points","operation-hint","operation-hint-text",
       "operation-timeline","elapsed","step-count","trace-count"].map(id => document.getElementById(id).innerText));
    await page.click("#operation-hint");
    await page.locator("#operation-choices button").first().click();
    await page.waitForFunction(() => document.querySelector("#operation-budget").textContent.includes("조치 1 /"));
    const before = await read();
    for (const mode of ["free","mission"]) {
      await page.click("#" + mode + "-mode");
      await page.click("#operation-mode");
      assert.deepEqual(await read(), before);
      assert.equal(await page.isDisabled("#operation-hint"),true);
    }
    page.once("dialog", d => d.accept());
    await page.selectOption("#variant",{index:1});
    assert.match(await page.innerText("#operation-budget"),/조치 0 \//);
    assert.equal(await page.isEnabled("#operation-hint"),true);
  },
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
    page.once("dialog", d => d.dismiss());
    await page.click("#new-operation");
    assert.deepEqual(await log(), history);
    page.once("dialog", d => d.accept());
    await page.click("#new-operation");
    assert.notDeepEqual(await log(), history);
  },
};
