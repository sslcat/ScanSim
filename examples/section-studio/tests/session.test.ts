import assert from "node:assert/strict";
import test from "node:test";
import {makeStore,review,filtered,compared,practiceChanged as change,type Store} from "../lib/session.ts";
import {evaluate,lessons} from "../lib/lessons.ts";
import {file} from "../lib/workspace.ts";

function score(store:Store,cm:number){
  const {index}=store.getState().practice;
  const {slug,initial}=lessons[index]!;
  const source=initial.replace(/slice [0-9]+/,"slice "+cm);
  store.dispatch(change({type:"edit",index,text:source}));
  const {revision}=store.getState().practice;
  const trial={slug,revision,source};
  store.dispatch(change({type:"send",trial}));
  const result=evaluate(trial);
  assert.ok(result.ok);
  store.dispatch(change({type:"reply",feedback:result.feedback}));
  return revision;
}

test("two stores cannot share an attempt or filter",()=>{
  const a=makeStore(),b=makeStore();
  score(a,90);a.dispatch(filtered("correct"));
  assert.equal(review(a.getState()).total,1);
  assert.deepEqual(review(b.getState()),{rows:[],total:0,filter:"all"});
});

test("history uses an earlier revision of one exercise, independent of visible results",()=>{
  const s=makeStore();
  const old=score(s,90);
  const newer=score(s,141);
  s.dispatch(change({type:"switch",index:1}));score(s,180);
  s.dispatch(compared(old));s.dispatch(filtered("misses"));
  const {rows,change:comparison}=review(s.getState());
  assert.ok(comparison);
  assert.equal(comparison.last.revision,newer);
  assert.equal(comparison.delta,51);
  assert.deepEqual(comparison.added,["B"]);assert.deepEqual(comparison.removed,["C"]);
  assert.equal(rows.find(x=>x.entry.revision===old)?.number,1);
  assert.ok(!rows.some(x=>x.entry.feedback.correct));
  s.dispatch(filtered("correct"));
  assert.deepEqual(review(s.getState()).change,comparison);
  s.dispatch(compared(null));assert.equal(review(s.getState()).change,undefined);
});

test("unknown revision and current result cannot become a baseline",()=>{
  const s=makeStore(),only=score(s,141);
  s.dispatch(compared(only));s.dispatch(compared(999));
  assert.equal(s.getState().baseline,null);
});

test("selection follows the latest check, then clears on history eviction",()=>{
  const s=makeStore(),id=score(s,90);score(s,141);s.dispatch(compared(id));
  score(s,140);assert.equal(review(s.getState()).change?.delta,50);
  for(let cm=141;cm<=168;cm++)score(s,cm);
  assert.equal(s.getState().practice.past.length,30);
  assert.equal(s.getState().baseline,null);
});

test("out-of-order scoring cannot overwrite a newer draft",()=>{
  const s=makeStore(),source=file(s.getState().practice);
  const trial={revision:0,source,slug:lessons[0]!.slug};
  s.dispatch(change({type:"send",trial}));
  const reply=evaluate(trial);assert.ok(reply.ok);
  s.dispatch(change({type:"edit",index:0,text:source+"\n"}));
  s.dispatch(change({type:"reply",feedback:reply.feedback}));
  assert.equal(review(s.getState()).total,0);
  assert.equal(file(s.getState().practice),source+"\n");
});
