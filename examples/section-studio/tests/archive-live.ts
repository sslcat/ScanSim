import assert from "node:assert/strict";
import {spawn,type ChildProcess} from "node:child_process";
import {once} from "node:events";
import {mkdirSync,mkdtempSync,writeFileSync,appendFileSync,existsSync} from "node:fs";
import {createServer,createConnection} from "node:net";
import {resolve,join} from "node:path";
import {setTimeout as wait} from "node:timers/promises";
import {chromium} from "playwright";
import {MongoClient} from "mongodb";
import {launch} from "./server.ts";

const local="127.0.0.1";
async function freePort(){
  const s=createServer().listen(0,local);
  await once(s,"listening");
  const addr=s.address();
  assert(addr && typeof addr!=="string");
  await new Promise<void>(resolve=>s.close(()=>resolve()));
  return addr.port;
}
const mongo=process.env.MONGOD_BIN, garnet=process.env.GARNET_BIN;
assert(mongo && existsSync(mongo) && garnet && existsSync(garnet),"Provide MONGOD_BIN and GARNET_BIN");
mkdirSync("scratch",{recursive:true});
const dir=mkdtempSync(resolve("scratch","archive-"));
const children=new Set<ChildProcess>();
async function start(file:string,port:number,args:string[]){
  const proc=spawn(resolve(file),[...args,"--port",String(port)],{cwd:dir,windowsHide:true,stdio:["ignore","pipe","pipe"]});
  children.add(proc);
  for(const stream of [proc.stdout,proc.stderr])stream.on("data",data=>appendFileSync(join(dir,port+".log"),data));
  for(let i=0;i<120;i++){
    if(proc.exitCode!==null)break;
    const socket=createConnection(port,local);
    try{await once(socket,"connect");return proc}catch{await wait(150)}finally{socket.destroy()}
  }
  throw Error("Local database did not start. Check scratch logs for port "+port);
}
async function stop(proc:ChildProcess) {
  if(proc.exitCode===null && proc.signalCode===null){
    const stopped=once(proc,"exit");
    proc.kill();
    await stopped;
  }
  children.delete(proc);
}
async function suite(){
  const mp=await freePort();
  await start(mongo!,mp,["--bind_ip",local,"--dbpath",dir,"--wiredTigerCacheSizeGB","0.25"]);
  const cp=await freePort();
  const cache=await start(garnet!,cp,["--bind",local,"--memory","128m","--index","8m","--no-obj","--no-pubsub"]);
  process.env.SCANSIM_MONGO_PORT=String(mp);
  process.env.SCANSIM_CACHE_PORT=String(cp);
  const server=await launch();
  const inspector=new MongoClient("mongodb://"+local+":"+mp,{directConnection:true});
  try{
    const url=server.base+"/api/v1/slices";
    const sample=url+"?lesson=boundary&height=175";
    assert.deepEqual(await (await fetch(url)).json(),{enabled:true,slices:[]});
    assert.equal((await fetch(sample)).status,404);
    const put=(url:string)=>fetch(url,{method:"PUT"}).then(async r=>{await r.arrayBuffer();return r.status});
    const codes=await Promise.all(Array.from({length:16},()=>put(sample)));
    console.log("Concurrent HTTP results",codes);
    assert.equal(codes.filter(c=>c===201).length,1);
    assert.equal(codes.filter(c=>c===200).length,15);
    const coll=inspector.db("scansim_studio").collection("slices_v1");
    assert.equal(await coll.countDocuments(),1);
    assert.deepEqual(Object.keys((await coll.findOne())!).sort(),["_id","height","lesson","savedAt"]);
    const path=async()=> (await (await fetch(sample)).json()).path;
    assert.equal(await path(),"MongoDB");
    assert.equal(await path(),"Cache");
    assert.equal(await put(url+"?lesson=isolate&height=100"),201);
    const browser=await chromium.launch({channel:"chrome"});
    const screenshot=async(name:string)=>page.screenshot({path:"scratch/archive-"+name+".png",fullPage:true});
    const page=await browser.newPage({viewport:{width:1250,height:850}});
    page.setDefaultTimeout(8500);
    const errors:string[]=[];
    page.on("pageerror",e=>errors.push(e.message));
    const review=()=>page.getByRole("button",{name:/^Review/}).click();
    const reopen=()=>page.getByRole("button",{name:"Open Overlap · 141 cm"}).click();
    try{
      await page.goto(server.base);
      await page.waitForSelector("canvas");
      await page.getByRole("slider").fill("141");
      await page.getByRole("button",{name:"Check slice"}).click();
      await page.getByText("Checked",{exact:true}).waitFor();
      await review();
      await page.getByRole("button",{name:"Save Overlap · 141 cm"}).click();
      await page.getByText("Saved Overlap · 141 cm.",{exact:true}).waitFor();
      await screenshot("library");
      await page.reload();
      await page.waitForSelector("canvas");
      await review();
      await reopen();
      await page.getByText("Replayed via MongoDB.").waitFor();
      assert.equal(await page.getByRole("slider").inputValue(),"141");
      await review();await reopen();
      await page.getByText("Replayed via Cache.").waitFor();
      await page.waitForSelector("canvas");await wait(500);
      await screenshot("replay");
      assert.deepEqual(errors,[]);
    }finally{await browser.close()}
    await stop(cache);
    assert.equal(await path(),"MongoDB (cache unavailable)");
    assert.equal(await coll.countDocuments(),3);
    for(let i=0;i<10;i++)assert.equal(await put(url+"?lesson=overlap&height="+i),201);
    assert.equal((await (await fetch(url)).json()).slices.length,12);
    const result={node:process.version,chrome:browser.version(),simultaneousPuts:16,created:1,repeated:15,
      uniqueAfterBurst:1,paths:["MongoDB","Cache","MongoDB (cache unavailable)"],replayAfterRefresh:141,
      pageErrors:errors,stored:await coll.countDocuments(),recent:12};
    writeFileSync("scratch/archive.json",JSON.stringify(result,null,2)+"\n");
    console.log(result);
  }finally{await inspector.close();await server.close()}
}
try {await suite()}catch(e){console.error(e);process.exitCode=1}
finally{await Promise.all([...children].map(stop))}
// Next holds the route's connection pool in its module cache. All temporary
// services and the HTTP listener have been stopped before leaving this process.
process.exit(process.exitCode??0);
