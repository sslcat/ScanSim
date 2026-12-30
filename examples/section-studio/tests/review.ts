import assert from "node:assert/strict";
import {chromium,firefox} from "playwright";
import {writeFileSync} from "node:fs";
import {launch} from "./server.ts";

const service=await launch();
const results=[];
try{
  for(const name of ["chrome","firefox"]){
    const browser=name==="chrome"?await chromium.launch({channel:"chrome"}):await firefox.launch();
    try{
      const page=await browser.newPage({viewport:{width:1290,height:832}});
      const errors:string[]=[];
      page.on("pageerror",e=>errors.push(e.message));
      page.on("console",m=>{if(m.type()==="error") errors.push(m.text())});
      page.setDefaultTimeout(9000);
      await page.goto(service.base);
      const button=(label:string)=>page.getByRole("button",{name:label,exact:true});
      await page.locator(".cm-content").waitFor();
      await button("Check slice").click();
      await button("Review (1)").waitFor();
      await page.getByRole("slider").fill("141");
      await page.locator(".cm-line").filter({hasText:"slice 141"}).waitFor();
      await button("Check slice").click();
      await button("Review (2)").waitFor();
      await button("2. Isolation").click();
      await button("Check slice").click();
      await button("Review (3)").click();
      const compare=button("Compare attempt 1 with latest");
      await compare.press("Enter");
      const panel=page.locator(".comparison");
      await panel.waitFor();
      assert.equal(await compare.evaluate(el=>getComputedStyle(el).backgroundColor),"rgb(18, 77, 96)");
      const result=await panel.innerText();
      assert.match(result,/90 → 141 cm/);assert.match(result,/\+51 cm/);
      assert.match(result,/Entered B/);assert.match(result,/Left C/);
      await page.screenshot({path:"scratch/"+name+"-review.png",fullPage:true});
      await button("Needs revision").click();
      assert.equal(await button("Replay attempt 2").count(),0);
      assert.equal(await panel.innerText(),result);
      await page.setViewportSize({width:375,height:854});
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await page.screenshot({path:"scratch/"+name+"-review-mobile.png",fullPage:true});
      await button("Clear comparison").click();
      assert.equal(await panel.count(),0);
      await button("Replay attempt 1").click();
      await page.locator(".cm-content").waitFor();
      assert.equal(await page.getByRole("slider").inputValue(),"90");
      await button("Review (3)").click();
      assert.equal(await button("Needs revision").getAttribute("aria-pressed"),"true");
      await button("All results").click();
      assert.equal(await page.locator(".trial").count(),3);
      await page.reload();
      await button("Review (0)").waitFor();
      assert.deepEqual(errors,[]);
      results.push({name,version:browser.version(),result,desktop:1290,mobile:375,
        hiddenResultCompared:true,keyboard:true,restored:90,isolatedAfterReload:true,errors});
    }finally{await browser.close()}
  }
  console.log(JSON.stringify(results,null,2));
  writeFileSync("scratch/review.json",JSON.stringify(results,null,2)+"\n");
}finally{await service.close()}
