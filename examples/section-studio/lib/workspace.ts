import {lessons,type Feedback,type Trial} from "./lessons.ts";
import {parse,requireScene,shapeKey,type Label} from "./program.ts";

export type Attempt=Trial & {feedback:Feedback};
export type State={
  index:number; revision:number; files:string[]; block:Label;
  pending?:Trial; error?:string; past:Attempt[]; solved:string[];
};
export const fresh=():State=>({index:0,revision:0,files:lessons.map(l=>l.initial),block:"A",past:[],solved:[]});
export const file=(s:State)=>s.files[s.index]!;
export function canReview(s:State){
  const p=parse(file(s));
  return p.ok&&shapeKey(p.scene)===shapeKey(requireScene(lessons[s.index]!.initial));
}

export type Action =
  | {type:"edit"; text:string; index:number}
  | {type:"select"; id:Label}
  | {type:"switch"; index:number}
  | {type:"restore"; item:Attempt}
  | {type:"send"; trial:Trial}
  | {type:"reply"; feedback:Feedback}
  | {type:"failure"; revision:number; message:string};

function changed(s:State){
  return {...s,revision:s.revision+1,pending:undefined,error:undefined};
}

export function update(s:State,a:Action):State {
  switch(a.type){
    case "edit":{
      if(s.index!==a.index||file(s)===a.text)return s;
      const files=s.files.slice();
      files[s.index]=a.text;
      return {...changed(s),files};
    }
    case "select":return a.id===s.block?s:{...s,block:a.id};
    case "switch":return !lessons[a.index]||a.index===s.index?s:
      {...changed(s),index:a.index,block:"A"};
    case "restore":{
      const index=lessons.findIndex(x=>x.slug===a.item.slug);
      if(index<0)return s;
      const files=s.files.slice();files[index]=a.item.source;
      return {...changed(s),files,index};
    }
    case "send":
      return s.pending||s.revision!==a.trial.revision||a.trial.source!==file(s)||
        a.trial.slug!==lessons[s.index]!.slug||!canReview(s)?s:
        {...s,pending:a.trial,error:undefined};
    case "reply":{
      const t=s.pending;
      if(!t||a.feedback.revision!==t.revision||a.feedback.slug!==t.slug||
          s.revision!==t.revision||t.source!==file(s))return s;
      const solved=a.feedback.correct&&!s.solved.includes(t.slug)?[...s.solved,t.slug]:s.solved;
      return {...s,pending:undefined,solved,past:[{...t,feedback:a.feedback},...s.past].slice(0,30)};
    }
    case "failure":
      return s.pending?.revision===a.revision?{...changed(s),error:a.message}:s;
  }
}
