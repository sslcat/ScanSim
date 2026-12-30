import {configureStore,createSelector,createSlice,type PayloadAction} from "@reduxjs/toolkit";
import {fresh,update,type Action,type State,type Attempt} from "./workspace.ts";

type Mode="all"|"misses"|"correct";
type Session={practice:State; filter:Mode; baseline:number|null};
const initial=():Session=>({practice:fresh(),filter:"all",baseline:null});

// Keep only an ID. A replay uses a new revision and never rewrites a scored attempt.
const session=createSlice({
  name:"studio",
  initialState:initial,
  reducers:{
    practiceChanged(state,action:PayloadAction<Action>){
      const next=update(state.practice,action.payload);
      if(next===state.practice)return;
      state.practice=next;
      if(state.baseline!==null&&!next.past.some(x=>x.revision===state.baseline)){
        state.baseline=null;
      }
    },
    filtered(state,action:PayloadAction<Mode>){state.filter=action.payload},
    compared(state,action:PayloadAction<number|null>){
      const id=action.payload;
      if(id===null){state.baseline=null;return}
      const target=state.practice.past.find(a=>a.revision===id);
      if(target&&latestFor(state.practice.past,target).revision!==id)state.baseline=id;
    }
  }
});

export const {practiceChanged,filtered,compared}=session.actions;
// The server and the browser each create a fresh store per mounted studio.
export const makeStore=()=>configureStore({reducer:session.reducer});
export type Store=ReturnType<typeof makeStore>;
export const practice=(state:Session)=>state.practice;
const history=(state:Session)=>state.practice.past;
const latestFor=(past:Attempt[],attempt:Attempt)=>past.find(x=>x.slug===attempt.slug)!;

export const review=createSelector(
  [history,(s:Session)=>s.filter,(s:Session)=>s.baseline],
  (past,filter,baseline)=>{
    const all=past.map((entry,index)=>({
      entry,number:past.length-index,canCompare:latestFor(past,entry)!==entry
    }));
    const rows=all.filter(({entry})=>filter==="all"||entry.feedback.correct===(filter==="correct"));
    const first=past.find(x=>x.revision===baseline);
    if(!first)return {rows,filter,total:past.length};
    // Compare within the same geometry, even when a filter hides one or both rows.
    const last=latestFor(past,first);
    const before=first.feedback.intersected,after=last.feedback.intersected;
    return {rows,filter,total:past.length,change:{
      first,last,delta:last.feedback.height-first.feedback.height,
      added:after.filter(x=>!before.includes(x)),removed:before.filter(x=>!after.includes(x))
    }};
  }
);
