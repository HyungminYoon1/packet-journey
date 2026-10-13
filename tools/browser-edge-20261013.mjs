import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {mkdir,writeFile} from "node:fs/promises";
import {resolve,basename} from "node:path";
const require=createRequire(resolve(process.env.PLAYWRIGHT_PACKAGE||"../output/playwright/implement-20261012/package.json"));
const {chromium}=require("playwright");
const app=basename(process.cwd()),base=process.env.EDGE_BASE_URL||"http://127.0.0.1:59540";
assert.equal(new URL(base).hostname,"127.0.0.1","isolated loopback only");
const out=resolve("output/playwright/edge-20261013");await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||"C:/Program Files/Google/Chrome/Application/chrome.exe",headless:true,args:["--mute-audio"]});
const checks=[],errors=[];
const check=(value,label)=>{assert(value,label);checks.push(label);};
async function click(page,selector,width){const el=page.locator(selector);if(width<500)await el.tap();else await el.click();}
async function settled(page){await page.waitForFunction(()=>!document.querySelector("#run").disabled&&document.querySelector("#result-label").textContent.startsWith("최종"));}
async function finishTrace(page){for(let i=0;i<150&&!await page.locator("#step").isDisabled();i++)await page.locator("#step").click();assert(await page.locator("#step").isDisabled());}
async function choose(page,label){await page.locator("#operation-choices button").filter({has:page.getByText(label,{exact:true})}).click();await finishTrace(page);}
async function mainFlow(page,width){

  await page.locator("#operation-picker").selectOption("cache-expiry");
  for(const label of ["만료 전 응답 사용","만료 시점까지 시간 진행","ETag로 조건부 재검증","유효 시간이 지나 재검증함"])await choose(page,label);
  check((await page.locator("#saved-progress").innerText()).includes("1 / 42"),width+": completed unaided cache diagnosis");
  const before=await page.evaluate(()=>localStorage.getItem("packet-journey-achievements-v1"));
  await page.locator("#play").focus();await page.keyboard.press("Enter");await finishTrace(page);
  check(await page.evaluate(raw=>localStorage.getItem("packet-journey-achievements-v1")===raw,before),width+": replay cannot duplicate achievement");
  await page.locator("#variant").selectOption("1");
  for(const label of ["만료 전 응답 사용","만료 시점까지 시간 진행","재검증 없이 저장본 사용"])await choose(page,label);
  check((await page.locator("#operation-feedback").innerText()).includes("must-revalidate"),width+": stale reuse rejected");
  for(const label of ["ETag로 조건부 재검증","유효 시간이 지나 재검증함"])await choose(page,label);
  check((await page.locator("#saved-progress").innerText()).includes("1 / 42"),width+": faulted completion not saved");
  await click(page,"#free-mode",width);await page.locator("#scenario").selectOption("offline");await page.locator("#cache").selectOption("dns");await finishTrace(page);
  check((await page.locator("#run-status").innerText())==="오류 확인",width+": DNS cache cannot repair offline");
  await page.locator("#scenario").selectOption("normal");await page.locator("#cache").selectOption("none");await click(page,"#play",width);
  await click(page,"#operation-mode",width);const title=await page.locator("#stage-title").innerText();await page.waitForTimeout(1000);
  check(await page.locator("#stage-title").innerText()===title,width+": rapid mode switch cancels playback");

}
async function fixtures(browser) {

  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:"reduce"});
  const page=await context.newPage();page.on("pageerror",e=>errors.push(e.message));page.setDefaultTimeout(15000);

  try{
    await page.addInitScript(()=>{Storage.prototype.setItem=function(){throw new DOMException("fixture quota","QuotaExceededError");};});
    await page.goto(base+"/"+app+"/");await page.locator("#operation-picker").selectOption("cache-expiry");
    for(const label of ["만료 전 응답 사용","만료 시점까지 시간 진행","ETag로 조건부 재검증","유효 시간이 지나 재검증함"])await choose(page,label);
    check((await page.locator("#saved-progress").innerText()).includes("0 / 42"),"TEST_DOUBLE quota cannot award durable achievement");
    check((await page.locator("#storage-status").innerText()).includes("저장하지 못"),"TEST_DOUBLE quota shown after playable completion");
    await page.screenshot({path:out+"/storage-quota.png",fullPage:true});
  }finally{await context.close();}
}

try{
  for(const width of process.env.EDGE_FIXTURES_ONLY?[]:[1440,390,320]){
    const context=await browser.newContext({viewport:{width,height:1000},hasTouch:width<500,isMobile:width<500,reducedMotion:"reduce"});
    const page=await context.newPage();page.setDefaultTimeout(15000);page.on("pageerror",e=>errors.push(e.message));
    try{
      await page.goto(base+"/"+app+"/");
      await mainFlow(page,width);
      check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),width+": no horizontal overflow");
      await page.screenshot({path:out+"/viewport-"+width+".png",fullPage:true});
    }catch(e){await page.screenshot({path:out+"/FAIL-"+width+".png",fullPage:true});throw e;}finally{await context.close();}
  }
  await fixtures(browser);
  check(errors.length===0,"no uncaught browser exceptions");
}finally{
  await writeFile(out+"/browser.json",JSON.stringify({app,checks,errors,fixtureNote:"Only named injected timing/storage fixtures are TEST_DOUBLE. Main UI uses actual browser input.",remoteCI:"NOT_RUN",live:"NOT_RUN"},null,2));
  await browser.close();
}
console.log(JSON.stringify({app,checks:checks.length,errors}));
