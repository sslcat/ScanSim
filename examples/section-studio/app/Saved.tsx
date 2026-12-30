"use client";

import {useEffect,useState} from "react";
import {idOf,rebuild,type Summary,type Slice} from "../lib/slices.ts";
import {lessons} from "../lib/lessons.ts";
import type {Attempt} from "../lib/workspace.ts";

const root="/api/v1/slices";
const path=(s:Slice)=>root+"?lesson="+encodeURIComponent(s.lesson)+"&height="+s.height;
const title=(s:Slice)=>lessons.find(x=>x.slug===s.lesson)?.title+" · "+s.height+" cm";
async function read(url:string,method="GET"){
  const response=await fetch(url,{method,cache:"no-store",signal:AbortSignal.timeout(6000)});
  if(!response.ok)throw Error("Could not access saved slices. Check local storage and retry.");
  return response.json();
}

export function Saved({last,restore}:{last?:Attempt;restore:(a:Attempt,source:string)=>void}){
  const [items,setItems]=useState<Summary[]>();
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const [retry,setRetry]=useState(0);
  const selected=last?{lesson:last.slug,height:last.feedback.height}:null;
  useEffect(()=>{
    let alive=true;
    read(root).then(r=>{if(alive&&r.enabled)setItems(r.slices)})
      .catch(()=>{if(alive)setMessage("Local archive unavailable.")});
    return ()=>{alive=false};
  },[retry]);

  async function run(action:()=>Promise<void>){
    setBusy(true);setMessage("");
    try{await action()}catch{setMessage("Archive unavailable. Your practice history is unchanged.")}
    finally{setBusy(false)}
  }
  if(!items)return message?<p>{message} <button onClick={()=>setRetry(i=>i+1)}>Retry archive</button></p>:null;
  return <div className="saved">
    <div className="row"><h2>Saved slices</h2><small>MongoDB · Last 12 unique positions</small></div>
    <p>Save the latest check on this device. Only the preset and height are needed for replay.</p>
    {selected&&<button className="primary" disabled={busy} onClick={()=>run(async()=>{
      const {added}=await read(path(selected),"PUT");
      setItems((await read(root)).slices);
      setMessage((added?"Saved ":"Already saved ")+title(selected)+".");
    })}>Save {title(selected)}</button>}
    <span role="status">{message}</span>
    {items.map(s=><div className="trial" key={idOf(s)}>
      <strong>{title(s)}</strong><span>Cut {s.cuts.join(" + ")||"none"}</span>
      <span className={s.correct?"yes":""}>{s.correct?"Correct":"Try again"}</span>
      <small>{new Date(s.savedAt).toLocaleString()}</small>
      <button disabled={busy} aria-label={"Open "+title(s)} onClick={()=>run(async()=>{
        const data=await read(path(s));
        if(idOf(data.item)!==idOf(s))throw Error("Unexpected selection");
        restore(rebuild(s),data.path);
      })}>Open</button>
    </div>)}
  </div>;
}
