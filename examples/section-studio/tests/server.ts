import {createServer} from "node:http";
import {once} from "node:events";
import {createRequire} from "node:module";
import {mkdirSync} from "node:fs";
import type {ServerResponse,IncomingMessage} from "node:http";

export async function launch(){
  process.env.NEXT_TELEMETRY_DISABLED="1";
  Object.assign(process.env,{NODE_ENV:"production"});
  mkdirSync("scratch",{recursive:true});
  const next=createRequire(import.meta.url)("next");
  const app=next({dev:false,dir:process.cwd(),hostname:"127.0.0.1"});
  await app.prepare();
  const handler=app.getRequestHandler();
  const server=createServer((request:IncomingMessage,response:ServerResponse)=>{
    handler(request,response).catch(()=>{
      response.statusCode=500;
      response.end("Request failed");
    });
  });
  server.listen(0,"127.0.0.1");await once(server,"listening");
  const addr=server.address();
  if(!addr||typeof addr==="string")throw Error("Expected a local server");
  return {base:"http://127.0.0.1:"+addr.port,close:async()=>{
    server.closeAllConnections();
    await new Promise<void>(done=>server.close(()=>done()));
    await app.close();
  }};
}
