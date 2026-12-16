import test from "node:test";
import assert from "node:assert/strict";
import {clipAtHeight,sampleLayout} from "../../layout/geometry.ts";
import {parse,hits,requireScene,selectedAt,replaceToken,shapeKey} from "../lib/program.ts";
import {lessons,evaluate,type Trial,type Feedback} from "../lib/lessons.ts";
import {canReview,file,fresh,update,type State} from "../lib/workspace.ts";
import {score} from "../lib/handler.ts";
import {points} from "../lib/samples.ts";

const first=lessons[0]!;
const base=first.initial;
const trial=(state:State):Trial=>({revision:state.revision,source:file(state),slug:lessons[state.index]!.slug});
function feedback(t:Trial):Feedback{
  const v=evaluate(t);
  if(!v.ok)throw Error(v.reason);
  return v.feedback;
}
const post=(body:string,type="application/json")=>score(new Request("http://localhost/api/score",{
  method:"POST",headers:{"content-type":type},body
}));

test("lexer stores offsets around whitespace and preserves comments",()=>{
  const x="# Δ\n"+base.replace("slice 90","  slice    90   # keep this");
  const s=requireScene(x);
  assert.equal(s.slice.line,3);
  assert.equal(replaceToken(x,s.slice,180),x.replace("90   #","180   #"));
  for(const item of s.blocks){
    assert.equal(selectedAt(s,item.row.from),item.id);
    assert.equal(selectedAt(s,item.row.to),item.id);
    for(const token of item.fields)assert.equal(x.slice(token.from,token.to),token.value);
  }
  assert.equal(selectedAt(s,0),undefined);
  assert.throws(()=>replaceToken(base,s.slice,180),/Stale/);
});
test("canonical geometry ignores line order and whitespace",()=>{
  const a=requireScene(base);
  const s=requireScene(base.split("\n").reverse().join("\n")+"\n# another");
  assert.equal(shapeKey(a),shapeKey(s));
  assert.deepEqual(hits(a),hits(s));
  assert.equal(evaluate({...trial(fresh()),source:s.source}).ok,true);
});

for(const [label,src] of Object.entries({
  duplicate:base+"\nbays 3",ambiguous:base+"\nslice 2",
  precision:base.replace("90","0.5"),negative:base.replace("90","-1"),
  high:base.replace("slice 90","slice 301"),nan:base.replace("90","NaN"),
  keyword:base+"\nunknown 10",limit:base+"\n#"+"a".repeat(2048),
  empty:"",overlap:base.replace("600 235","201 300"),
  badBase:base.replace("20 175","175 175"),ids:base.replace("block B","block A"),
  outside:base.replace("990 365","1199 365"),extra:base.replace("bays 3","bays 3 1"),
  incomplete:base.split("\n").slice(0,-1).join("\n"),invalidBreak:base.replace("\n","\r\n")
}))test("rejects "+label,()=>assert.equal(parse(src).ok,false));

test("every integer height gives the expected result using hand-derived intervals",()=>{
  const intervals=[[125,175],[105,145],[175,200]] as const;
  let count=0;
  for(const [i,l] of lessons.entries()){
    const source=requireScene(l.initial);
    const [firstHeight,end]=intervals[i]!;
    for(let cm=0;cm<=300;cm++){
      const reply=feedback({slug:l.slug,source:replaceToken(l.initial,source.slice,cm),revision:cm});
      assert.equal(reply.correct,cm>=firstHeight&&cm<end,l.slug+" height "+cm);
      assert.equal(reply.height,cm);count++;
    }
  }
  assert.equal(count,903);
});
test("review reports both missed and extra blocks",()=>{
  const r=feedback(trial(fresh()));
  assert.deepEqual(r.missing,["B"]);assert.deepEqual(r.extra,["C"]);assert.equal(r.correct,false);
});
test("workspace reset, edits and selection leave other drafts intact",()=>{
  const a=fresh(),b=update(a,{type:"edit",index:0,text:base.replace("90","145")});
  const c=update(b,{type:"switch",index:1});
  assert.equal(file(a),base);
  assert.equal(file(c),lessons[1]!.initial);
  assert.equal(file(update(c,{type:"switch",index:0})),file(b));
  assert.equal(update(c,{type:"edit",index:0,text:"wrong"}),c);
  assert.equal(update(c,{type:"switch",index:88}),c);
  assert.equal(update(c,{type:"select",id:"B"}).revision,c.revision);
});
test("moving block coordinates makes the file unscorable",()=>{
  const s=update(fresh(),{type:"edit",index:0,text:base.replace("600 235","601 235")});
  assert.equal(canReview(s),false);assert.equal(evaluate(trial(s)).ok,false);
  assert.equal(update(s,{type:"send",trial:trial(s)}).pending,undefined);
});
test("stale success and error cannot overwrite newer work, even with the same source",()=>{
  const a=fresh(),request=trial(a);
  const b=update(a,{type:"send",trial:request});
  assert.equal(update(b,{type:"send",trial:request}),b);
  const c=update(update(b,{type:"switch",index:1}),{type:"switch",index:0});
  const d=update(c,{type:"send",trial:trial(c)});
  assert.equal(update(d,{type:"reply",feedback:feedback(request)}),d);
  assert.equal(update(d,{type:"failure",revision:0,message:"old"}),d);
  const e=update(d,{type:"reply",feedback:feedback(trial(c))});
  assert.equal(e.past.length,1);
  assert.equal(update(e,{type:"reply",feedback:feedback(trial(c))}),e);
});
test("retry uses a new revision and a replay restores the file across lessons",()=>{
  let a=fresh();
  a=update(a,{type:"send",trial:trial(a)});
  a=update(a,{type:"failure",revision:0,message:"offline"});
  assert.equal(a.error,"offline");assert.equal(a.revision,1);
  a=update(a,{type:"send",trial:trial(a)});
  assert.equal(a.error,undefined);
  a=update(a,{type:"reply",feedback:feedback(trial(a))});
  const next=update(a,{type:"switch",index:2});
  assert.equal(file(update(next,{type:"restore",item:a.past[0]!})),base);
});
test("review retains only the last thirty snapshots",()=>{
  let s=fresh();
  for(let i=0;i<42;i++){
    s=update(s,{type:"edit",index:0,text:base.replace("90",String(i))});
    s=update(s,{type:"send",trial:trial(s)});
    s=update(s,{type:"reply",feedback:feedback(trial(s))});
  }
  assert.equal(s.past.length,30);assert.equal(s.past[29]!.feedback.height,12);
});
test("point sampling, height clipping and malformed triples",()=>{
  const raw=sampleLayout(3,.25);
  assert.deepEqual(points(3,300),raw);
  const section=points(3,100);
  assert(section.length>0&&section.length<raw.length);
  for(let i=1;i<section.length;i+=3)assert(section[i]!<=1);
  assert.throws(()=>clipAtHeight(new Float32Array(2),1));
  assert.throws(()=>clipAtHeight(raw,NaN));
  assert.throws(()=>sampleLayout(9));
});
test("API returns typed feedback without echoing the file",async()=>{
  const r=await post(JSON.stringify(trial(fresh())));
  assert.equal(r.status,200);assert.equal(r.headers.get("cache-control"),"no-store");
  const answer=await r.json();
  assert.deepEqual(answer,{ok:true,feedback:feedback(trial(fresh()))});
});
test("API rejects missing fields, invented scores and altered exercises",async()=>{
  for(const v of [null,{},false,[],{...trial(fresh()),correct:true},{...trial(fresh()),revision:-1},
    {...trial(fresh()),slug:"bad"},{...trial(fresh()),source:""},{...trial(fresh()),source:base.replace("600 235","601 235")}]){
    assert.equal((await post(JSON.stringify(v))).status,422);
  }
});
test("API rejects malformed JSON, wrong media type and excess bytes",async()=>{
  assert.equal((await post("{")).status,400);
  assert.equal((await post("{}","text/plain")).status,415);
  assert.equal((await post("x".repeat(8193))).status,413);
  assert.equal((await post("⛺".repeat(3000))).status,413);
});
test("completion outlasts the thirty retained attempts",()=>{
  let s=fresh();
  for(const height of [125,...Array.from({length:31},(_,i)=>i)]){
    s=update(s,{type:"edit",index:0,text:base.replace("90",String(height))});
    s=update(s,{type:"send",trial:trial(s)});
    s=update(s,{type:"reply",feedback:feedback(trial(s))});
  }
  assert.equal(s.past.some(x=>x.feedback.correct),false);
  assert.deepEqual(s.solved,["overlap"]);
});
