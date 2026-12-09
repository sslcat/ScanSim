const {test,expect}=require('@playwright/test')
test('synthetic partitions, clipping, and point coordinates',async({page})=>{
 await page.goto('/examples/layout/')
 const counts=page.locator('#count')
 await expect(counts).toHaveText(/visible points/)
 const full=parseInt(await counts.textContent())
 const result=await page.evaluate(async()=>{
  const {sampleLayout,clipAtHeight}=await import('/examples/layout/geometry.ts')
  const p=sampleLayout(3), cut=clipAtHeight(p,1)
  const verts=new Set(), ys=[]
  for(let i=0;i<p.length;i+=3)verts.add([p[i],p[i+1],p[i+2]].join(','))
  for(let i=1;i<cut.length;i+=3)ys.push(cut[i])
  return {unique:verts.size===p.length/3,boundary:verts.has('4,3,6'),max:Math.max(...ys),below:clipAtHeight(p,-1).length}
 })
 expect(result).toEqual({unique:true,boundary:true,max:1,below:0})
 await page.getByLabel('Rooms').fill('4');expect(parseInt(await counts.textContent())).toBeGreaterThan(full)
 await page.getByLabel('Clip height').press('Home');expect(parseInt(await counts.textContent())).toBeLessThan(full)
 await page.getByLabel('Clip height').press('End')
 const c=page.locator('canvas'),bounds=await c.boundingBox()
 // Probe the middle of the rendered scene; only an actual ray intersection passes.
 for(let dy=-45;dy<=45;dy+=9){
  await c.click({position:{x:Math.floor(bounds.width/2),y:Math.floor(bounds.height/2)+dy}})
  if((await page.locator('#pick').textContent()).endsWith(' m'))break
 }
 await expect(page.locator('#pick')).toHaveText(/^\d+\.\d+, \d+\.\d+, \d+\.\d+ m$/)
})