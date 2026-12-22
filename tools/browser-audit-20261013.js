async (page) => {
  const checks=[],errors=[],assert=(ok,label)=>{if(!ok)throw new Error(label);checks.push(label);},output="../output/qa-20261013/packet-journey";
  page.on("pageerror",e=>errors.push(e.message));await page.setViewportSize({width:1440,height:1000});
  assert(new URL(page.url()).hostname==="127.0.0.1","Use an isolated loopback QA context");
  if (await page.locator("#clear-progress").isEnabled()) { await page.locator("#clear-progress").click(); await page.locator("dialog[open] button").last().click(); }
  const choose=async label=>{
    await page.locator("#operation-choices button").filter({has:page.getByText(label,{exact:true})}).click();
    // Advance the visible trace without modifying modeled elapsed time.
    for(let guard=0;guard<150;guard++){
      if(await page.locator("#step").isDisabled())break;
      await page.locator("#step").click();
    }
    assert(await page.locator("#step").isDisabled(),`Trace completed: ${label}`);
  };
  await page.locator("#operation-picker").selectOption("cache-expiry");
  await choose("만료 전 응답 사용");await choose("만료 시점까지 시간 진행");
  assert((await page.locator("#diagnostic-summary").innerText()).includes("1000 / 1000"),"Exact expiry retains the body");
  await choose("ETag로 조건부 재검증");assert((await page.locator("#diagnostic-summary").innerText()).includes("HTTP 304"),"Unchanged cached body revalidated");
  await choose("유효 시간이 지나 재검증함");assert((await page.locator("#saved-progress").innerText()).includes("1 / 42"),"Unaided diagnosis durably completes");
  await page.locator("#controlled-comparison summary").click();
  await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:output+"/desktop.png",fullPage:true});
  for(const width of [390,320]){await page.setViewportSize({width,height:844});await page.evaluate(()=>window.scrollTo(0,0));assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`No overflow at ${width}`);await page.screenshot({path:output+`/mobile-${width}.png`,fullPage:true});}
  await page.locator("#variant").selectOption("1");await choose("만료 전 응답 사용");await choose("만료 시점까지 시간 진행");
  await choose("재검증 없이 저장본 사용");assert((await page.locator("#operation-feedback").innerText()).includes("must-revalidate"),"Stale reuse rejected with reason");
  await choose("ETag로 조건부 재검증");assert((await page.locator("#diagnostic-summary").innerText()).includes("HTTP 200"),"Changed server body replaced with 200");
  await choose("유효 시간이 지나 재검증함");assert((await page.locator("#saved-progress").innerText()).includes("1 / 42"),"Faulted diagnosis does not add an achievement");
  await page.locator("#variant").selectOption("0");await page.locator("#operation-picker").selectOption("retry-cascade");
  await choose("현재 재시도 기록 확인");assert((await page.locator("#operation-evidence").innerText()).includes("접수 27개"),"Retry cascade computed as 27 jobs");
  await choose("재시도는 클라이언트 한 곳에서");assert((await page.locator("#operation-evidence").innerText()).includes("27 → 3개"),"Repair computes three jobs");
  await choose("겹친 재시도가 대기열을 늘림");
  await page.locator("#free-mode").click();await page.locator("#scenario").selectOption("offline");
  for(const cache of ["none","dns","http"]){await page.locator("#cache").selectOption(cache);while(!(await page.locator("#step").isDisabled()))await page.locator("#step").click();assert((await page.locator("#run-status").innerText())===(cache==="http"?"응답 확인":"오류 확인"),`Offline result for ${cache}`);}
  await page.locator("#scenario").selectOption("normal");await page.locator("#cache").selectOption("none");await page.locator("#play").click();
  await page.locator("#operation-mode").click();const title=await page.locator("#stage-title").innerText();await page.waitForTimeout(700);
  assert(await page.locator("#stage-title").innerText()===title,"Mode switch cancels pending playback");
  assert(errors.length===0,"No uncaught page errors");return {checks,errors,screenshots:output};
}
