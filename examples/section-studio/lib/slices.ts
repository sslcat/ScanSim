import {evaluate,lessons} from "./lessons.ts";
import {replaceToken,requireScene} from "./program.ts";
import type {Attempt} from "./workspace.ts";

// A shareable selection is a preset and a height, never user-supplied source or names.
export type Slice = {lesson:string; height:number};
export type Summary = Slice & {savedAt:string; correct:boolean; cuts:string[]};
export type ReadPath = "MongoDB" | "Cache" | "MongoDB (cache unavailable)";
export const idOf = (s:Slice) => "v1:"+s.lesson+":"+s.height;

export function parseSlice(q:URLSearchParams):Slice|null {
  const lesson=q.get("lesson"), height=q.get("height");
  if(q.size!==2 || !lessons.some(l=>l.slug===lesson) || !lesson || !height ||
    !/^(0|[1-9][0-9]{0,2})$/.test(height) || Number(height)>300)return null;
  return {lesson,height:Number(height)};
}

export function rebuild(s:Slice):Attempt {
  const preset=lessons.find(item=>item.slug===s.lesson);
  if(!preset)throw Error("Unknown lesson");
  const source=replaceToken(preset.initial,requireScene(preset.initial).slice,s.height);
  const trial={source,slug:s.lesson,revision:0};
  const result=evaluate(trial);
  if(!result.ok)throw Error(result.reason);
  return {...trial,feedback:result.feedback};
}

export function summary(s:Slice,savedAt:string):Summary {
  const {correct,intersected}=rebuild(s).feedback;
  return {lesson:s.lesson,height:s.height,correct,cuts:intersected,savedAt};
}

// The key is immutable within a geometry edition. Keep the listing authoritative.
export type Archive = {
  latest():Promise<Summary[]>;
  save(slice:Slice):Promise<boolean>;
  find(slice:Slice):Promise<Summary|null>;
};
export type Cache = {
  get(key:string):Promise<string|null>;
  put(key:string,value:string):Promise<void>;
};

export async function replay(s:Slice,db:Archive,cache?:Cache) {
  const key="section-studio:"+idOf(s);
  let path:ReadPath="MongoDB";
  if(cache){
    try {
      const hit=await cache.get(key);
      if(hit!==null){
        const item=JSON.parse(hit);
        if(item.lesson===s.lesson && item.height===s.height &&
           typeof item.savedAt==="string" && Number.isFinite(Date.parse(item.savedAt))){
          return {item:summary(s,item.savedAt),path:"Cache" as ReadPath};
        }
      }
    } catch { path="MongoDB (cache unavailable)" }
  }
  const item=await db.find(s);
  if(!item)return null;
  if(cache && path==="MongoDB"){
    try { await cache.put(key,JSON.stringify(item)) }
    catch { path="MongoDB (cache unavailable)" }
  }
  return {item,path};
}

const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"cache-control":"no-store"}});
export async function archiveRequest(req:Request,open:()=>{db:Archive;cache?:Cache}|undefined){
  const url=new URL(req.url), host=req.headers.get("host");
  const origin=req.headers.get("origin");
  if(!host || !/^(localhost|127\.0\.0\.1)(:\d{1,5})?$/.test(host) ||
     (origin && origin!==url.protocol+"//"+host) ||
     req.headers.get("sec-fetch-site")==="cross-site")
    return reply({error:"Local access only"},403);
  if(!["GET","PUT"].includes(req.method))return reply({error:"Unsupported method"},405);
  const badInput=()=>reply({error:"Use a preset and a height only"},400);
  if(url.search.length>80 || Number(req.headers.get("content-length"))>0)return badInput();
  if(req.body){
    // Some HTTP adapters wrap an empty PUT in a stream. Reject any actual bytes.
    const reader=req.body.getReader();
    try {
      const chunk=await reader.read();
      if(!chunk.done){void reader.cancel();return badInput()}
    } catch {return badInput()} finally {reader.releaseLock()}
  }
  const list=req.method==="GET" && !url.search;
  const s=parseSlice(url.searchParams);
  if(!list&&!s)return reply({error:"Invalid preset or height"},422);
  try{
    const store=open();
    if(!store)return list?reply({enabled:false}):reply({error:"Archive disabled"},404);
    const {db,cache}=store;
    if(!s)return reply({enabled:true,slices:await db.latest()});
    if(req.method==="PUT"){
      const added=await db.save(s);
      return reply({added},added?201:200);
    }
    const result=await replay(s,db,cache);
    return result?reply(result):reply({error:"Slice not found"},404);
  }catch{
    return reply({error:"Archive temporarily unavailable"},503);
  }
}
