"use client";

import {useEffect,useReducer,useRef,useState} from "react";
import {letters,parse,replaceToken,type Label} from "../lib/program.ts";
import {lessons,type ResponseBody} from "../lib/lessons.ts";
import {fresh,file,canReview,update} from "../lib/workspace.ts";
import {Source} from "./Source";
import {World,colors} from "./World";
import {Saved} from "./Saved";

const labelText=(x:Label[])=>x.length?x.join(" + "):"none";
const fill=(id:Label)=>({backgroundColor:colors[id]});

export default function Studio(){
  const [s,dispatch]=useReducer(update,undefined,fresh);
  const [panel,setPanel]=useState<"practice"|"review">("practice");
  const [opened,setOpened]=useState<{path:string;revision:number}>();
  const source=file(s),lesson=lessons[s.index]!;
  const compiled=parse(source);
  const scene=compiled.ok?compiled.scene:null;
  const unchanged=canReview(s);
  const current=s.past[0];
  const active=scene?.blocks.find(b=>b.id===s.block);
  const inflight=useRef<AbortController|null>(null);
  useEffect(()=>()=>{inflight.current?.abort();inflight.current=null},[s.revision]);
  const select=(id:Label)=>dispatch({type:"select",id});
  const edit=(text:string)=>dispatch({type:"edit",text,index:s.index});

  async function check(){
    if(!unchanged||inflight.current||s.pending)return;
    const trial={slug:lesson.slug,revision:s.revision,source};
    const controller=new AbortController();
    inflight.current=controller;
    dispatch({type:"send",trial});
    const timer=window.setTimeout(()=>controller.abort(),7000);
    try{
      const response=await fetch("/api/score",{
        method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(trial),
        signal:controller.signal
      });
      const data=await response.json() as ResponseBody;
      if(!data.ok||!response.ok||data.feedback.revision!==trial.revision||data.feedback.slug!==trial.slug)
        throw Error("Unexpected result");
      dispatch({type:"reply",feedback:data.feedback});
    }catch{
      dispatch({type:"failure",revision:trial.revision,message:"Could not check this slice. Try again."});
    }finally{
      window.clearTimeout(timer);
      if(inflight.current===controller)inflight.current=null;
    }
  }
  const answer=current&&current.revision===s.revision&&!s.error&&!s.pending?current.feedback:undefined;
  const solved=new Set(s.solved);
  return <>
    <header><div className="wrap mast">
      <span className="mark"><svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
        <path d="M2 21 16 28 30 21M2 15 16 22 30 15" fill="none" stroke="#68e2ca" strokeWidth="2.5"/>
        <path d="M2 9 16 2 30 9 16 16Z" fill="#acf4df"/>
      </svg>Section Studio<span>ScanSim</span></span>
      <nav>{(["practice","review"] as const).map(x=>
        <button key={x} onClick={()=>setPanel(x)} aria-pressed={panel===x}>
          {x==="practice"?"Practice":"Review ("+s.past.length+")"}</button>)}</nav>
    </div></header>
    <main className="wrap">
      <div className="heading"><div>
        <div className="eyebrow">Spatial reasoning &nbsp; / &nbsp; Horizontal sections</div>
        <h1>{panel==="practice"?"Find the right slice":"Review attempts"}</h1>
      </div>
      <div className="progress">
        <span>{solved.size} of {lessons.length} solved</span>
        {lessons.map((l,i)=><button className={solved.has(l.slug)?"solved":""}
          aria-pressed={s.index===i&&panel==="practice"} key={l.slug}
          aria-label={(i+1)+". "+l.title} aria-description={solved.has(l.slug)?"Solved":"Unsolved"}
          onClick={()=>{dispatch({type:"switch",index:i});setPanel("practice")}}>{i+1}. {l.title}</button>)}
      </div></div>
      {panel==="practice"?<div className="columns">
        <section className="card stage">
          <div className="prompt"><span className="task">Goal {s.index+1}</span>
            <h2>Cut through {lesson.target.join(" and ")} only.</h2>
            <span>{lesson.target.map(id=><i key={id} style={fill(id)}>{id}</i>)}</span>
          </div>
          {scene?<><World scene={scene} active={s.block} onPick={select}/>
            <div className="tool">
              <div className="measure">
                <label htmlFor="height">Slice height</label>
                <input type="range" min="0" max="300" step="1" value={scene.height} id="height"
                  onChange={e=>edit(replaceToken(source,scene.slice,e.target.valueAsNumber))}/>
                <output htmlFor="height">{scene.height} cm</output>
                <button className="primary" disabled={!!s.pending||!unchanged||!!answer}
                  onClick={check}>{s.pending?"Checking…":answer?"Checked":"Check slice"}</button>
              </div>
              <div role="status" className={"tip "+(answer?.correct?"yes":"")}>
                {opened?.revision===s.revision&&!answer&&<strong>Replayed via {opened.path}. </strong>}
                {s.error||(!unchanged?"Layout changed. Restore the exercise to check your answer.":
                  s.pending?"Checking the current revision…":answer?
                    (answer.correct?"Correct. You cut through "+labelText(answer.intersected)+" only.":
                      "Try again. "+(answer.missing.length?"Missed "+labelText(answer.missing)+". ":"")+
                      (answer.extra.length?"Also cut through "+labelText(answer.extra)+".":"")):
                      "Move the plane. A block counts at its base and stops counting at its top.")}
              </div>
            </div></>:<div className="issue" role="alert"><h2>Preview paused</h2>
              {!compiled.ok&&<p>Line {compiled.line} · {compiled.message}</p>}
              <button onClick={()=>edit(lesson.initial)}>Restore exercise</button></div>}
        </section>
        <aside>
          <section className="card inspector">
            <div className="row"><h2>Block inspector</h2><small>cm</small></div>
            <div className="bars intro"><span>Block</span><span>Base</span><span>Height range</span><span>Top</span></div>
            {letters.map(id=>{
              const b=scene?.blocks.find(x=>x.id===id);
              return <button key={id} className="bars" disabled={!b} aria-label={"Inspect "+id}
                aria-pressed={s.block===id} onClick={()=>select(id)}>
                <i style={fill(id)}>{id}</i><span>{b?.low??"–"}</span>
                <span className="track">{b&&scene&&<>
                  <span style={{...fill(id),left:b.low/3+"%",width:(b.high-b.low)/3+"%"}}/>
                  <b style={{left:scene.height/3+"%"}}/></>}</span>
                <span>{b?.high??"–"}</span>
              </button>;
            })}
            <p>{active?"Selected "+active.id+" at x "+active.x+", z "+active.z+" cm.":"Edit the source to resume."}</p>
          </section>
          <section className="card editor">
            <div className="row"><h2>{lesson.slug}.section</h2>
              <button onClick={()=>edit(lesson.initial)} disabled={source===lesson.initial}>Restore</button></div>
            <Source key={lesson.slug} text={source} active={s.block} onType={edit} onPick={select}/>
            <p>Change the slice or explore another layout. Scoring uses the original blocks.</p>
          </section>
        </aside>
      </div>:<section className="card review">
        <div className="row"><h2>Attempt history</h2><small>Last 30 · This tab only</small></div>
        {!s.past.length&&<p>Check a slice in Practice to see its result here.</p>}
        {s.past.map((item,index)=>{
          const f=item.feedback;
          return <div className="trial" key={item.revision}>
            <strong>{lessons.find(x=>x.slug===item.slug)!.title} <small>v{item.revision}</small></strong>
            <span>{f.height} cm</span><span>Cut {labelText(f.intersected)}</span>
            <span className={f.correct?"yes":""}>{f.correct?"Correct":
              [f.missing.length?"Missed "+labelText(f.missing):"",f.extra.length?"Extra "+labelText(f.extra):""].filter(Boolean).join(" · ")}</span>
            <button aria-label={"Replay attempt "+(s.past.length-index)} onClick={()=>{
              dispatch({type:"restore",item});setPanel("practice")
            }}>Replay</button>
          </div>;
        })}
        <p>Replay replaces the current draft of that exercise. Rechecking records a new attempt.</p>
        <Saved last={current} restore={(item,path)=>{
          setOpened({path,revision:s.revision+1});
          dispatch({type:"restore",item});setPanel("practice")
        }}/>
      </section>}
      <footer><span>ScanSim · Synthetic geometry lab</span><span>Local practice only · No participant data saved</span></footer>
    </main>
  </>;
}
