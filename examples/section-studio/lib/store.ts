import {MongoClient,MongoServerError} from "mongodb";
import {createClient} from "@redis/client";
import {idOf,summary,type Archive,type Cache,type Slice} from "./slices.ts";

type Stored=Slice & {_id:string;savedAt:Date};
const build=(row:Stored)=>summary(row,row.savedAt.toISOString());

function localPort(value:string) {
  const port=Number(value);
  if(!/^\d+$/.test(value)||port<1024||port>65535) throw Error("Invalid local port");
  return port;
}

function archive(port:number):Archive {
  const client=new MongoClient("mongodb://127.0.0.1:"+port,{
    directConnection:true, serverSelectionTimeoutMS:1500, socketTimeoutMS:3000, maxPoolSize:6
  });
  const slices=client.db("scansim_studio").collection<Stored>("slices_v1");
  let index:Promise<string>|undefined;
  return {
    async latest(){
      index??=slices.createIndex({savedAt:-1,_id:1}).catch(e=>{index=undefined;throw e});
      await index;
      return (await slices.find().sort({savedAt:-1,_id:1}).limit(12).toArray()).map(build);
    },
    async save(s){
      try {
        const write=await slices.updateOne({_id:idOf(s)},{$setOnInsert:{
          lesson:s.lesson,height:s.height,savedAt:new Date()
        }},{upsert:true});
        return write.upsertedCount===1;
      } catch(e) {
        // A simultaneous first insert of this unique key can win the race.
        if(e instanceof MongoServerError && e.code===11000 && await slices.findOne({_id:idOf(s)})) return false;
        throw e;
      }
    },
    async find(s){
      const row=await slices.findOne({_id:idOf(s)});
      return row?build(row):null;
    }
  };
}

function transient(port:number):Cache {
  const client=createClient({
    socket:{host:"127.0.0.1",port,reconnectStrategy:false,connectTimeout:450},
    disableOfflineQueue:true,commandOptions:{timeout:500}
  });
  client.on("error",()=>{ /* The replay route reports the fallback in its response. */ });
  let connecting:Promise<unknown>|undefined;
  async function ready(){
    if(client.isReady)return;
    connecting??=client.connect().finally(()=>{connecting=undefined});
    await connecting;
  }
  return {
    async get(k){await ready();return client.get(k)},
    async put(k,v){await ready();await client.set(k,v,{expiration:{type:"EX",value:120}})}
  };
}

let store:{db:Archive;cache?:Cache}|undefined;
export function open(){
  const mongo=process.env.SCANSIM_MONGO_PORT, cache=process.env.SCANSIM_CACHE_PORT;
  if(!mongo)return;
  return store??={db:archive(localPort(mongo)),cache:cache?transient(localPort(cache)):undefined};
}
