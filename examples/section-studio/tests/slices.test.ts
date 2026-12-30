import assert from "node:assert/strict";
import test from "node:test";
import {lessons} from "../lib/lessons.ts";
import {archiveRequest,idOf,parseSlice,rebuild,replay,summary,type Archive} from "../lib/slices.ts";

const example={lesson:"overlap",height:141};
const saved=summary(example,"2026-01-01T00:00:00.000Z");
const db:Archive={save:async()=>true,find:async()=>saved,latest:async()=>[saved]};
const host="127.0.0.1:3499", root="http://"+host+"/api/v1/slices";
const request=(suffix="",method="GET",headers:Record<string,string>={},body?:string)=>
  new Request(root+suffix,{method,headers:{host,...headers},body});

test("all 903 preset positions round-trip as distinct keys with a reconstructed attempt",()=>{
  const keys=new Set<string>();
  for(const lesson of lessons)for(let height=0;height<=300;height++){
    const q=new URLSearchParams({lesson:lesson.slug,height:String(height)});
    const slice=parseSlice(q)!;
    const {feedback}=rebuild(slice);
    assert.equal(feedback.height,height);
    assert.equal(feedback.slug,lesson.slug);
    keys.add(idOf(slice));
  }
  assert.equal(keys.size,903);
});
test("accepts only canonical heights, known lessons and no extra keys",()=>{
  for(const suffix of ["","-1","301","1.2"," 3","0x3","1&height=1","2&x=1","01","NaN"]){
    assert.equal(parseSlice(new URLSearchParams("lesson=overlap&height="+suffix)),null);
  }
  assert.equal(parseSlice(new URLSearchParams("lesson=bad&height=1")),null);
});
test("the local archive is off by default and rejects cross-site requests and arbitrary payloads",async()=>{
  const off=()=>undefined;
  assert.deepEqual(await (await archiveRequest(request(),off)).json(),{enabled:false});
  assert.equal((await archiveRequest(request("?lesson=overlap&height=2"),off)).status,404);
  assert.equal((await archiveRequest(request("","PUT",{},"source"),off)).status,400);
  assert.equal((await archiveRequest(request("","GET",{host:"unknown.invalid"}),off)).status,403);
  assert.equal((await archiveRequest(request("","PUT",{origin:"https://other.invalid"}),off)).status,403);
  assert.equal((await archiveRequest(request("","GET",{"sec-fetch-site":"cross-site"}),off)).status,403);
  assert.equal((await archiveRequest(request("","DELETE"),off)).status,405);
  assert.equal((await archiveRequest(request("?lesson=overlap&height=400"),off)).status,422);
});
test("cache failure or malformed value falls back, never trusts a cached score",async()=>{
  const fail=async():Promise<never>=>{throw Error("offline")};
  const noop=async()=>{};
  for(const cache of [{get:fail,put:noop},{get:async()=>null,put:fail}]){
    assert.deepEqual(await replay(example,db,cache),{item:saved,path:"MongoDB (cache unavailable)"});
  }
  for(const raw of ["{",JSON.stringify({...saved,lesson:"boundary"}),JSON.stringify({...saved,correct:false,cuts:[]})]){
    const result=await replay(example,db,{get:async()=>raw,put:noop});
    assert.deepEqual(result?.item,saved);
  }
  assert.equal(saved.correct,true);
  assert.equal(await replay(example,{...db,find:async()=>null}),null);
});
test("a failed archive reports unavailability without leaking driver diagnostics",async()=>{
  const reply=await archiveRequest(request(),()=>{throw Error("internal details")});
  assert.equal(reply.status,503);
  assert.deepEqual(await reply.json(),{error:"Archive temporarily unavailable"});
});
