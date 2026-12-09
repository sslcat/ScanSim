const {test,expect}=require('@playwright/test')
const legacy=require('../migration/vue2-slider.cjs')
test('Vue 2 input contract updates its parent once per keyboard step',async({page})=>{
 await page.setContent('<div id="fixture"></div>')
 await page.addScriptTag({path:require.resolve('vue2/dist/vue.js')})
 await page.evaluate(source=>{
  const component={props:['value'],render:Function('return ('+source+')')()}
  new Vue({el:'#fixture',data:{offset:0,changes:0},components:{LegacySlider:component},
   template:'<main><legacy-slider v-model="offset" @input="changes++"/><output>{{offset}}/{{changes}}</output></main>'})
 },legacy.render.toString().replace(/^render\(/,'function('))
 await page.getByRole('slider').press('ArrowRight')
 await expect(page.locator('output')).toHaveText('1/1')
})
test('viewer loads real synthetic slices, translates controls and restores a saved preset after reload',async({page,request})=>{
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/')
 const status=page.getByRole('status').filter({hasText:'Synthetic slice loaded'})
 await expect(status).toBeVisible()
 const canvas=page.locator('canvas')
 await expect(canvas).toBeVisible()
 await canvas.hover();await page.mouse.down();await page.mouse.move(510,375,{steps:12});await page.mouse.up();await page.mouse.wheel(0,-80)
 await page.screenshot({path:'docs/images/scanner.png'})
 await page.getByRole('combobox',{name:'Slice orientation'}).press('ArrowDown');await page.getByRole('option',{name:'Sagittal'}).click()
 const response=page.waitForResponse(r=>r.url().endsWith('/api/slices/sagittal/17') && r.status()===200)
 await page.getByRole('slider').press('ArrowRight')
 const data=await (await response).json()
 expect(data.index).toBe(17);expect(data.pixels).toHaveLength(33)
 await expect(page.locator('output')).toHaveText('1')
 const name='Sagittal +1'
 await page.getByLabel('Preset name').fill(name)
 const created=page.waitForResponse(r=>r.url().endsWith('/api/presets')&&r.request().method()==='POST')
 await page.getByRole('button',{name:'Save preset',exact:true}).click()
 expect((await created).status()).toBe(201)
 await page.reload();await page.getByRole('button',{name,exact:true}).last().click()
 await expect(status).toHaveAttribute('data-axis','sagittal')
 await expect(page.locator('output')).toHaveText('1')
 await page.getByRole('button',{name:'Español'}).click()
 await expect(page.getByText('Corte sintético cargado')).toBeVisible()
 await expect(page.locator('html')).toHaveAttribute('lang','es')
 await page.screenshot({path:'docs/images/sagittal-es.png'})
 for(const axis of ['axial','coronal','sagittal']){
  const center=await (await request.get('/api/slices/'+axis+'/16')).json()
  expect(center.pixels[16][16]).toBe(190)
  const edge=await (await request.get('/api/slices/'+axis+'/0')).json()
  expect(edge.pixels.flat().every(v=>v===0)).toBe(true)
 }
 expect(errors).toEqual([])
})