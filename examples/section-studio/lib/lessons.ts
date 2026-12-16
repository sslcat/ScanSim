import {hits,parse,requireScene,shapeKey,type Label} from "./program.ts";

type Lesson={slug:string; title:string; target:Label[]; initial:string};
export const lessons:Lesson[]=[
  {slug:"overlap",title:"Overlap",target:["A","B"],initial:
`bays 3
slice 90

#       x   z  base top
block A 200 310  20 175
block B 600 235 125 260
block C 990 365  45 110`},
  {slug:"isolate",title:"Isolation",target:["B"],initial:
`bays 2
slice 180

#       x   z  base top
block A 200 220  30 105
block B 570 385  80 235
block C 980 245 145 280`},
  {slug:"boundary",title:"Boundary",target:["A","C"],initial:
`bays 4
slice 205

#       x   z  base top
block A 180 375 150 200
block B 610 240   5 175
block C 945 365 175 250`},
];

export type Trial={slug:string; revision:number; source:string};
export type Feedback={slug:string; revision:number; height:number; correct:boolean;
  intersected:Label[]; missing:Label[]; extra:Label[]};
export type ResponseBody={ok:true; feedback:Feedback}|{ok:false; reason:string};
export const isTrial=(v:unknown):v is Trial=>{
  if(typeof v!=="object"||v===null||Array.isArray(v))return false;
  const x=v as Record<string,unknown>;
  return Object.keys(x).length===3&&typeof x.slug==="string"
    &&lessons.some(s=>s.slug===x.slug)&&typeof x.source==="string"
    &&typeof x.revision==="number"&&Number.isSafeInteger(x.revision)
    &&x.revision>=0;
};

export function evaluate(body:unknown):ResponseBody{
  if(!isTrial(body))return {ok:false,reason:"Choose a valid exercise and revision."};
  const lesson=lessons.find(x=>x.slug===body.slug)!;
  const p=parse(body.source);
  if(!p.ok)return {ok:false,reason:p.message};
  if(shapeKey(p.scene)!==shapeKey(requireScene(lesson.initial)))
    return {ok:false,reason:"Restore the original block layout to score this exercise."};
  const intersected=hits(p.scene);
  const extra=intersected.filter(id=>!lesson.target.includes(id));
  const missing=lesson.target.filter(id=>!intersected.includes(id));
  return {ok:true,feedback:{slug:lesson.slug,revision:body.revision,height:p.scene.height,
    correct:!missing.length&&!extra.length,intersected,missing,extra}};
}
