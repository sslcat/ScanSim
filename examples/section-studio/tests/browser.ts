import {chromium,firefox,type Page} from "playwright";
import assert from "node:assert/strict";
import {launch} from "./server.ts";
import {lessons} from "../lib/lessons.ts";
import {writeFileSync} from "node:fs";

const service=await launch();
const results:Record<string,unknown>[]=[];
const buffer=(ms:number)=>new Promise<void>(done=>setTimeout(done,ms));
async function scenario(page:Page,name:string) {
  page.setDefaultTimeout(7000);
  const errors:string[]=[],unexpected:string[]=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("response",r=>{
    if(r.status()>=400&&!r.url().includes("/api/score"))unexpected.push(r.status()+" "+r.url().split("?")[0]);
  });
  const button=(label:string)=>page.getByRole("button",{name:label,exact:true});
  const editor=page.locator(".cm-content");
  const slider=page.getByRole("slider");
  const waitText=async(str:string)=>page.getByText(str,{exact:true}).first().waitFor();
  const select=async(id:string)=>{
    await page.locator('.bars[aria-pressed="true"][aria-label="Inspect '+id+'"]').waitFor();
    await page.locator(".cm-activeLine").filter({hasText:"block "+id}).waitFor();
  };
  const save=async(label:string)=>page.screenshot({path:"scratch/"+name+"-"+label+".png",fullPage:true});
  const type=async(value:string)=>{
    await editor.click();
    await page.keyboard.press("Control+a");await page.keyboard.insertText(value);
  };
  const valid=async(cm:number)=>{
    await slider.fill(String(cm));await waitText(cm+" cm");
    await page.locator(".cm-line").filter({hasText:"slice "+cm}).waitFor();
  };
  try{
    await page.goto(service.base);
    await editor.waitFor();
    await select("A");
    await button("Pick C").waitFor();
    await page.waitForFunction(()=>document.querySelector<HTMLElement>('[data-label="A"]')?.style.left);
    assert((await page.locator(".projection").innerText()).includes("3D model"));
    // Click the mesh below the projected pin, rather than a DOM overlay.
    const pin=(await button("Pick B").boundingBox())!;
    const x=pin.x+pin.width/2,y=pin.y+pin.height+29;
    assert.equal(await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.tagName,{x,y}),"CANVAS");
    await page.mouse.click(x,y);
    await select("B");
    await page.locator(".cm-line").filter({hasText:"block C"}).click();
    await select("C");
    await button("Inspect A").click();await select("A");
    await button("Check slice").click();
    await waitText("Try again. Missed B. Also cut through C.");
    await button("Review (1)").waitFor();

    await valid(140);
    await slider.press("ArrowUp");
    await page.locator(".cm-line").filter({hasText:"slice 141"}).waitFor();
    await button("Inspect B").click();await select("B");
    await button("Check slice").click();await waitText("Correct. You cut through A + B only.");
    await waitText("1 of 3 solved");await save("practice");

    await button("2. Isolation").click();await waitText("180 cm");
    await type("bays 0");
    await page.getByRole("alert").filter({hasText:"Preview paused"}).waitFor();
    assert.equal(await page.locator("canvas").count(),0);
    await type(lessons[1]!.initial.replace("570 385","580 385"));
    await waitText("Layout changed. Restore the exercise to check your answer.");
    assert(await button("Check slice").isDisabled());
    await button("Restore").click();await valid(130);
    await button("1. Overlap").click();await waitText("141 cm");
    await button("2. Isolation").click();await waitText("130 cm");

    // Let a real request finish on the server, then delay delivery until another file is active.
    let release!:()=>void,seen!:()=>void;
    const held=new Promise<void>(ok=>release=ok);
    const underway=new Promise<void>(ok=>seen=ok);
    await page.route("**/api/score",async route=>{
      const response=await route.fetch();seen();await held;
      await route.fulfill({response}).catch(()=>{});
    },{times:1});
    await button("Check slice").click();
    await Promise.race([underway,buffer(4500).then(()=>{throw Error("Check did not start")})]);
    await button("3. Boundary").click();await waitText("205 cm");
    release();await page.unrouteAll({behavior:"wait"});
    await button("Review (2)").waitFor();
    assert.equal(await page.locator(".yes").count(),0);
    await valid(175);
    await page.route("**/api/score",async route=>route.abort(),{times:1});
    await button("Check slice").click();
    await waitText("Could not check this slice. Try again.");
    await button("Check slice").click();await waitText("Correct. You cut through A + C only.");
    await button("2. Isolation").click();
    await button("Check slice").click();await waitText("Correct. You cut through B only.");
    await waitText("3 of 3 solved");
    await button("Review (4)").click();await waitText("Attempt history");
    assert.equal(await page.locator(".trial").count(),4);
    await save("history");
    await button("Replay attempt 1").click();
    await waitText("90 cm");await waitText("Cut through A and B only.");
    await page.setViewportSize({width:390,height:844});
    await valid(135);await button("Check slice").click();
    await waitText("Correct. You cut through A + B only.");
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await save("narrow");
    // WebGL context loss must still leave a keyboard-operable elevation.
    const lost=await page.evaluate(()=>{
      const ext=document.querySelector("canvas")?.getContext("webgl2")?.getExtension("WEBGL_lose_context");
      if(!ext)return false;
      ext.loseContext();return true;
    });
    if(lost){
      await waitText("2D elevation · WebGL unavailable");
      await button("Inspect C").click();await select("C");await valid(139);
      await page.getByRole("img",{name:"Front elevation in centimetres"}).waitFor();
    }
    const invalid=await page.request.post(service.base+"/api/score",{data:{slug:"overlap",correct:true}});
    assert.equal(invalid.status(),422);
    assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
    return {name,webgl2:true,meshPick:true,editor:true,feedback:true,staleIgnored:true,
      failedRequestRetried:true,reviewEntries:4,replay:true,narrowWidth:390,contextLossExercised:lost,
      invalidScoreRejected:invalid.status(),unexpected,pageErrors:errors};
  }catch(err){
    console.error(name,errors,unexpected);
    await save("error");
    throw err;
  }
}
try{
  for(const name of ["chrome","firefox"]){
    const browser=name==="chrome"?await chromium.launch({channel:"chrome"}):await firefox.launch();
    try{
      const page=await browser.newPage({viewport:{width:1320,height:875}});
      const record={version:browser.version(),...await scenario(page,name)};
      console.log(JSON.stringify(record));results.push(record);
    }finally{await browser.close()}
  }
  writeFileSync("scratch/browsers.json",JSON.stringify(results,null,2)+"\n");
}catch(e){console.error(e);process.exitCode=1}
finally{await service.close()}
