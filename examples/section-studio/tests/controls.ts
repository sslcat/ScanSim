import {AxeBuilder} from "@axe-core/playwright";
import {chromium,firefox,type Page} from "playwright";
import assert from "node:assert/strict";
import {writeFileSync} from "node:fs";
import {launch} from "./server.ts";

const service=await launch();
const checks=[];
async function inspect(page:Page,name:string){
  page.setDefaultTimeout(8500);
  const errors:string[]=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error")errors.push(m.text().slice(0,140))});
  const initial=await page.goto(service.base);
  const html=await initial!.text();
  assert.match(html,/<slice-stepper><input[^>]*type="range"/);
  const field=page.getByRole("slider",{name:"Slice height"});
  const lower=page.getByRole("button",{name:"Lower slice by one centimeter"});
  const raise=page.getByRole("button",{name:"Raise slice by one centimeter"});
  const toolbar=page.locator(".measure");
  await lower.waitFor();
  await page.locator(".cm-content").waitFor();
  const height=async(n:number)=>{
    await page.locator(".cm-line").filter({hasText: new RegExp("slice "+n+"$")}).waitFor();
    assert.equal(await field.inputValue(),String(n));
    assert.equal(await field.getAttribute("aria-valuetext"),n+(n===1?" centimeter":" centimeters"));
    assert.equal(await toolbar.locator("output").innerText(),n+" cm");
  };
  await field.press("Home"); await height(0);
  assert.equal(await lower.getAttribute("aria-disabled"),"true");
  await lower.press("Enter"); await height(0);
  await raise.press("Space"); await height(1);
  await field.press("End"); await height(300);
  await raise.press("Enter"); await height(300);
  assert.equal(await raise.getAttribute("aria-disabled"),"true");
  await lower.click();await height(299);
  await field.press("ArrowRight");await height(300);
  await page.getByRole("button",{name:/^Review/}).click();
  assert.equal(await toolbar.count(),0);
  await page.getByRole("button",{name:"Practice",exact:true}).click();
  await lower.waitFor();
  await field.fill("140");
  await field.press("Tab");
  assert(await raise.evaluate(el=>el.matches(":focus-visible")));
  await page.keyboard.press("Enter");
  await height(141);
  await page.waitForFunction(()=>document.querySelector<HTMLElement>('[data-label="A"]')?.style.left);
  const results=[];
  for(const width of [1320,360]){
    await page.setViewportSize({width,height:900});
    await page.evaluate(()=>document.fonts.ready);
    const box=await toolbar.boundingBox();assert(box&&box.x>=0&&box.x+box.width<=width);
    for(const hit of [lower,raise,field]){
      const b=await hit.boundingBox();
      assert(b&&b.width>=24&&b.height>=24&&b.x>=0&&b.x+b.width<=width);
    }
    const scan=await new AxeBuilder({page}).include(".measure").analyze();
    if(scan.violations.length)console.error(scan.violations.map(v=>[v.id,v.nodes.map(n=>n.target.join(" "))]));
    assert.equal(scan.violations.length,0);
    const contrast=await toolbar.evaluate(section=>{
      const host=section.querySelector("slice-stepper")!;
      const buttons=[...host.shadowRoot!.querySelectorAll("button")];
      const light=(v:string)=>{
        const [r,g,b]=v.match(/\d+/g)!.slice(0,3).map(n=>Number(n)/255)
          .map(x=>x<=0.04045?x/12.92:Math.pow((x+0.055)/1.055,2.4));
        return r!*0.2126+g!*0.7152+b!*0.0722;
      };
      return [...buttons,section.querySelector("output")!,section.querySelector(".primary")!].map(node=>{
        const style=getComputedStyle(node);
        const a=light(style.color), b=light(style.backgroundColor);
        return Number(((Math.max(a,b)+0.05)/(Math.min(a,b)+0.05)).toFixed(2));
      });
    });
    assert(contrast.length===4&&contrast.every(value=>value>=4.5));
    results.push({width,contrast,axe:scan.testEngine.version,rulesPassed:scan.passes.length,
      violations:scan.violations.length,incomplete:scan.incomplete.map(v=>v.id)});
    if(width===1320){
      await page.screenshot({path:"scratch/"+name+"-height.png",fullPage:true});
    }else{
      await page.locator(".tool").screenshot({path:"scratch/"+name+"-narrow-height.png"});
    }
  }
  await page.getByRole("button",{name:"Check slice"}).click();
  await page.getByText("Correct. You cut through A + B only.",{exact:true}).waitFor();
  assert.deepEqual(errors,[]);
  return {name,scope:".measure",steps:[0,1,300,299,300,140,141],
    controlInServerHTML:true,keyboard:true,remount:true,scoring:true,tests:results,errors};
}
try{
  for(const name of ["chrome","firefox"]){
    const browser=name==="chrome"?await chromium.launch({channel:"chrome"}):await firefox.launch();
    try{
      const context=await browser.newContext({viewport:{width:1320,height:900}});
      const entry={version:browser.version(),...await inspect(await context.newPage(),name)};
      console.log(JSON.stringify(entry));
      checks.push(entry);
    }finally{await browser.close()}
  }
  writeFileSync("scratch/controls.json",JSON.stringify(checks,null,2)+"\n");
}finally{await service.close()}
