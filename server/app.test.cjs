const request=require('supertest')
const {createApp}=require('./app.cjs')
const app=createApp({presets:{findMany:async()=>[],create:async({data})=>({id:1,...data})},imagery:async(axis,index)=>({axis,index})})
test('returns a validated synthetic slice request',async()=>{
 await request(app).get('/api/slices/axial/16').expect(200,{axis:'axial',index:16})
 await request(app).get('/api/slices/axial/33').expect(400)
})
test('creates valid presets and rejects invalid orientations',async()=>{
 await request(app).post('/api/presets').send({name:'Center',axis:'axial',index:16}).expect(201)
 await request(app).post('/api/presets').send({name:'Bad',axis:'wrong',index:16}).expect(400)
})
