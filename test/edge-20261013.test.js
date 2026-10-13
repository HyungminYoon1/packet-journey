import test from "node:test";
import assert from "node:assert/strict";
// Injected storage fixture, never a real user's browser data.
function device() {
  const data=new Map();
  return {data,getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
}
const stamp="2026-10-13T00:00:00.000Z";
const peer={completed:1,total:3,updatedAt:stamp};
import {createProgressStore,RECORD_KEY,SUMMARY_KEY} from "../dist/src/progress.js";
import {cacheFreshness,simulateRetries,createDiagnostic,takeDiagnosticDecision} from "../dist/src/diagnostics.js";
test("EDGE silent summary write is reported separately from durable completion",()=>{
  const s=device(),set=s.setItem;s.setItem=(k,v)=>{if(k!==SUMMARY_KEY)set(k,v);};
  const store=createProgressStore(["one"],s,()=>new Date(stamp));
  assert.deepEqual(store.complete("one"),{saved:true,summary:false});
});
test("EDGE silent private deletion cannot report cleared or erase summary",()=>{
  const s=device(),store=createProgressStore(["one"],s,()=>new Date(stamp));store.complete("one");
  const before=s.getItem(SUMMARY_KEY);s.removeItem=()=>{};
  assert.equal(store.clear(),false);assert.equal(s.getItem(SUMMARY_KEY),before);
});
test("EDGE silent summary removal cannot report full clear",()=>{
  const s=device(),store=createProgressStore(["one"],s,()=>new Date(stamp));store.complete("one");
  s.setItem=()=>{};assert.equal(store.clear(),false);assert.equal(s.getItem(RECORD_KEY),null);
});
test("EDGE cache exact expiry and invalid types leave caller data untouched",()=>{
  for(const age of [0,999,1000,1001]){
    const input={age,lifetime:1000};assert.deepEqual(cacheFreshness(input),{fresh:age<1000,remaining:Math.max(0,1000-age)});
    assert.deepEqual(input,{age,lifetime:1000});
  }
  for(const age of [-1,NaN,Infinity,"0",null])assert.throws(()=>cacheFreshness({age,lifetime:1000}));
});
test("EDGE deadline equality is late and one millisecond later admits every original GET",()=>{
  const at=simulateRetries({service:1,timeout:3,gatewayRetries:false});
  const after=simulateRetries({service:1,timeout:4,gatewayRetries:false});
  assert.equal(at.jobs[2].accepted,false);assert.equal(after.completed,3);assert.equal(after.submitted,3);
  assert.deepEqual(after,simulateRetries({service:1,timeout:4,gatewayRetries:false}));
});
test("EDGE retry bounds remain FIFO, bounded and deterministic",()=>{
  for(const service of [1,1000])for(const timeout of [1,10000]){
    const input={service,timeout},a=simulateRetries(input);
    assert.deepEqual(a,simulateRetries(input));assert(a.submitted<=27);
    a.jobs.forEach((job,i)=>{assert.equal(job.finish-job.start,service);if(i)assert(job.start>=a.jobs[i-1].finish);});
    assert.equal(a.drainTime,a.jobs.at(-1).finish);
  }
  for(const value of [0,1001,1.5,NaN,"1",null])assert.throws(()=>simulateRetries({service:value}));
});
test("EDGE completed diagnostic rejects repeated decisions without mutating history",()=>{
  let s=createDiagnostic("cache-expiry",2,true);
  for(const action of ["use-cache","wait","revalidate","cause"])s=takeDiagnosticDecision(s,action);
  const before=structuredClone(s);assert.equal(s.phase,"complete");
  assert.throws(()=>takeDiagnosticDecision(s,"cause"));assert.deepEqual(s,before);
});
test("EDGE retry after quota and clear preserves peer and never duplicates ID",()=>{
  const s=device();s.setItem(SUMMARY_KEY,JSON.stringify({version:1,apps:{"sense-lab":peer}}));
  const set=s.setItem,store=createProgressStore(["one"],s,()=>new Date(stamp));
  s.setItem=()=>{throw Error("fixture quota");};assert.equal(store.complete("one").saved,false);
  s.setItem=set;store.complete("one");store.complete("one");assert.deepEqual(store.list(),["one"]);
  assert.equal(store.clear(),true);assert.equal(store.clear(),true);
  assert.deepEqual(JSON.parse(s.getItem(SUMMARY_KEY)).apps,{"sense-lab":peer});
});
