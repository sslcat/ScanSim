import {strict as assert} from "node:assert";
import {writeFileSync} from "node:fs";
import {cpus,platform,release} from "node:os";
import {chromium,firefox} from "playwright";
import {clipAtHeight,sampleLayout} from "../../layout/geometry.ts";
import {points} from "../lib/samples.ts";
import {launch} from "./server.ts";

// Compare equivalent XYZ values before collecting timings.
const visits=Array.from({length:120},(_,i)=>({bays:i%8+1,height:(i*29)%301}));
const cold=(b:number,h:number)=>clipAtHeight(sampleLayout(b,.25),h/100);
for(const {bays,height} of visits)assert.deepEqual(cold(bays,height),points(bays,height));
function round(x:number){return +x.toFixed(4)}
function stats(samples:number[]){
  const sorted=samples.slice().sort((a,b)=>a-b);
  const value=(q:number)=>sorted[Math.ceil(q*sorted.length)-1]!;
  return {count:samples.length,p50ms:round(value(.5)),p95ms:round(value(.95)),rawMs:samples.map(round)};
}
const rebuild:number[]=[],reuse:number[]=[];
for(let i=0;i<140;i++){
  const {bays,height}=visits[(i+100)%120]!;
  const time=(op:typeof points)=>{
    const start=performance.now();const output=op(bays,height);
    const elapsed=performance.now()-start;
    assert(output.length>0);
    return elapsed;
  };
  const [a,b]=i%2?[time(cold),time(points)]:[time(points),time(cold)].reverse();
  if(i>=20){rebuild.push(a!);reuse.push(b!)}
}
console.log("Recompute / cached input points, median ms",stats(rebuild).p50ms,stats(reuse).p50ms);

const service=await launch();
const browsers=[];
try{
  for(const name of ["chrome","firefox"]){
    const browser=name==="chrome"?await chromium.launch({channel:"chrome"}):await firefox.launch();
    try{
      const page=await browser.newPage({viewport:{width:1320,height:875}});
      await page.goto(service.base);
      await page.waitForFunction(()=>document.querySelector<HTMLElement>('[data-label="B"]')?.style.left);
      const data=await page.evaluate(async()=>{
        const gl=document.querySelector("canvas")!.getContext("webgl2")!;
        if(!gl)throw Error("WebGL2 required for this measurement");
        const frame=()=>new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
        const el=document.querySelector<HTMLInputElement>("#height")!;
        const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")!.set!;
        const measurements=[];
        for(let i=0;i<42;i++){
          const cm=String((i*43+21)%301);
          await frame();
          const start=performance.now();
          setter.call(el,cm);
          el.dispatchEvent(new Event("input",{bubbles:true}));
          let match=false;
          for(let n=0;n<90&&!match;n++){
            await frame();
            match=document.querySelector("output")?.textContent===cm+" cm"&&
              document.querySelector(".cm-content")?.textContent?.includes("slice "+cm)===true;
          }
          if(!match)throw Error("Editor and slider did not synchronize");
          const elapsed=performance.now()-start;
          if(i>=6)measurements.push(elapsed);
        }
        return {webgl:gl.getParameter(gl.VERSION),measurements};
      });
      const sample={name,version:browser.version(),webgl:data.webgl,ui:stats(data.measurements)};
      browsers.push(sample);console.log(name,sample.version,"UI median / p95",sample.ui.p50ms,sample.ui.p95ms);
    }finally{await browser.close()}
  }
  const results={
    environment:{os:platform(),osRelease:release(),cpu:cpus()[0]?.model?.trim(),node:process.version},
    geometry:{checkedEqual:visits.length,spacingMetres:.25,prewarm:20,rebuild:stats(rebuild),reuse:stats(reuse)},
    interaction:{input:"synthetic range events, viewport 1320 x 875, local production build",
       stop:"first animation frame observing both the output label and updated editor text",
       prewarm:6,browsers}
  };
  writeFileSync("scratch/benchmark.json",JSON.stringify(results,null,2)+"\n");
}catch(e){console.error(e);process.exitCode=1}
finally{await service.close()}
