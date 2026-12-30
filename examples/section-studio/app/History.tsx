"use client";

import {useDispatch,useSelector} from "react-redux";
import {compared,filtered,review,type Store} from "../lib/session.ts";
import {lessons} from "../lib/lessons.ts";
import type {Attempt} from "../lib/workspace.ts";

const lessonTitle=(x:Attempt)=>lessons.find(l=>l.slug===x.slug)!.title;
const names=(x:string[])=>x.join(" + ")||"none";
export function History({replay}:{replay:(item:Attempt)=>void}){
  const {rows,total,filter,change}=useSelector(review);
  const dispatch=useDispatch<Store["dispatch"]>();
  return <>
    <div className="row flex-wrap"><h2>Attempt history</h2><small>Last 30 · This tab only</small></div>
    {total===0?<p>Check a slice in Practice to see its result here.</p>:<>
      <div className="d-flex flex-wrap align-items-center gap-2 px-3 pb-3">
        {(["all","misses","correct"] as const).map(mode=>
          <button key={mode} aria-pressed={filter===mode} onClick={()=>dispatch(filtered(mode))}>
            {{all:"All results",misses:"Needs revision",correct:"Correct only"}[mode]}
          </button>)}
        <small className="ms-sm-auto" role="status">Showing {rows.length} of {total}</small>
      </div>
      <div aria-live="polite">
        {change&&<section className="comparison d-flex flex-wrap align-items-center gap-3 p-3 mx-3 mb-3">
          <div><small>Compared with latest · {lessonTitle(change.first)}</small>
            <h2 className="mt-1">{change.first.feedback.height} → {change.last.feedback.height} cm
              <span className="ms-2">({change.delta>0?"+":""}{change.delta} cm)</span></h2></div>
          <div><strong>Entered</strong> {names(change.added)}</div>
          <div><strong>Left</strong> {names(change.removed)}</div>
          <button className="ms-sm-auto" onClick={()=>dispatch(compared(null))}>Clear comparison</button>
        </section>}
      </div>
      {rows.length===0&&<p>No attempts match this filter. Select All results to see your history.</p>}
      {rows.map(({entry:item,number,canCompare})=>{
        const f=item.feedback;
        return <div className="trial" key={item.revision}>
          <strong>{lessonTitle(item)} <small>v{item.revision}</small></strong>
          <span>{f.height} cm</span><span>Cut {names(f.intersected)}</span>
          <span className={f.correct?"yes":""}>{f.correct?"Correct":
            [f.missing.length?"Missed "+names(f.missing):"",f.extra.length?"Extra "+names(f.extra):""].filter(Boolean).join(" · ")}</span>
          <div className="d-flex flex-wrap gap-2 justify-content-end">
            {canCompare&&<button aria-label={"Compare attempt "+number+" with latest"}
              aria-pressed={item.revision===change?.first.revision}
              onClick={()=>dispatch(compared(change?.first.revision===item.revision?null:item.revision))}>Compare</button>}
            <button aria-label={"Replay attempt "+number} onClick={()=>replay(item)}>Replay</button>
          </div>
        </div>;
      })}
      <p>Compare an earlier slice with the latest check for that exercise. Replay replaces the draft and keeps the history.</p>
    </>}
  </>;
}
