const express = require('express')
function createApp({presets, imagery}) {
  const app=express()
  app.use(express.json({limit:'16kb'}))
  app.get('/api/health', (req,res)=>res.json({status:'ok'}))
  app.get('/api/slices/:axis/:index', async (req,res)=>{
    const {axis,index}=req.params
    if(!['axial','coronal','sagittal'].includes(axis)||!/^\d+$/.test(index)||Number(index)>32)
      return res.status(400).json({error:'Choose a valid axis and slice index from 0 to 32'})
    try {res.json(await imagery(axis,Number(index)))}
    catch {res.status(503).json({error:'Imaging service unavailable'})}
  })
  app.get('/api/presets',async (req,res)=>res.json(await presets.findMany({orderBy:{id:'asc'}})))
  app.post('/api/presets',async(req,res)=>{
    const {name,axis,index}=req.body??{}
    if(typeof name!=='string'||!name.trim()||name.length>80||!['axial','coronal','sagittal'].includes(axis)||!Number.isInteger(index)||index<0||index>32)
      return res.status(400).json({error:'Invalid preset'})
    res.status(201).json(await presets.create({data:{name:name.trim(),axis,index}}))
  })
  return app
}
module.exports={createApp}
