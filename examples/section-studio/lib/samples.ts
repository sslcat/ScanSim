import {sampleLayout,clipAtHeight} from "../../layout/geometry.ts";

// Cache the eight possible floor layouts, never the learner's source.
const cache=new Map<number,Float32Array>();
export function points(bays:number,height:number){
  let src=cache.get(bays);
  if(!src){src=sampleLayout(bays,0.25);cache.set(bays,src)}
  return clipAtHeight(src,height/100);
}
