const {PrismaClient}=require('@prisma/client')
const {createApp}=require('./app.cjs')
const prisma=new PrismaClient()
const base=process.env.IMAGING_URL || 'http://127.0.0.1:5000'
createApp({presets:prisma.preset, imagery:async(axis,index)=>{
 const response=await fetch(base+'/slice/'+axis+'/'+index,{signal:AbortSignal.timeout(3000)})
 if(!response.ok) throw new Error('Imaging service failed')
 return response.json()
}}).listen(3001,'127.0.0.1')
