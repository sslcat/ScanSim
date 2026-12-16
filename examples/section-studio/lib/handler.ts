import {evaluate} from "./lessons.ts";
const LIMIT = 8192;
function reply(value:unknown,status:number) {
  return Response.json(value,{status,headers:{"cache-control":"no-store"}});
}
const deny=(status:number,reason:string)=>reply({ok:false,reason},status);

export async function score(request:Request) {
  if(request.headers.get("content-type")?.split(";")[0]?.trim()!=="application/json")
    return deny(415,"Send JSON.");
  if(!request.body)return deny(400,"Missing response.");
  if(Number(request.headers.get("content-length"))>LIMIT)return deny(413,"Response too large.");
  const reader=request.body.getReader();
  const bytes=new Uint8Array(LIMIT);
  let used=0;
  try{
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      if(used+value.length>LIMIT){
        await reader.cancel();
        return deny(413,"Response too large.");
      }
      bytes.set(value,used);used+=value.length;
    }
    const data=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes.subarray(0,used)));
    const result=evaluate(data);
    return reply(result,result.ok?200:422);
  }catch{
    return deny(400,"The response could not be read.");
  }finally{reader.releaseLock()}
}
