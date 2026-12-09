const request=require('supertest')
const {createApp}=require('./app.cjs')
const app=createApp({presets:{},imagery:async()=>{throw Error('unavailable')}})
test.each(['oblique/2','axial/-1','axial/1.5','coronal/33'])('rejects invalid slice %s',async path=>{
 await request(app).get('/api/slices/'+path).expect(400)
})
test('reports an unavailable upstream',async()=>{
 await request(app).get('/api/slices/axial/16').expect(503,{error:'Imaging service unavailable'})
})
test.each([{name:' '},{index:33},{index:0.5},{name:'a'.repeat(81)}])('validates preset fields %o',async invalid=>{
 await request(app).post('/api/presets').send({name:'Center',axis:'axial',index:16,...invalid}).expect(400)
})