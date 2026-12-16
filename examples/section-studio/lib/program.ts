// File coordinates are integer centimetres. The viewer converts them to metres.
export const letters = ["A", "B", "C"] as const;
export type Label = typeof letters[number];
export type Span = {from:number; to:number; line:number};
export type Token = Span & {value:string};
export type Item = {
  id:Label; x:number; z:number; low:number; high:number; row:Span; fields:Token[];
};
export type Scene = {
  source:string; bays:number; height:number; slice:Token; blocks:Item[];
};
export type Diagnostic = {ok:false; line:number; message:string};
export type Parsed = {ok:true; scene:Scene}|Diagnostic;

const fail = (line:number,message:string):Diagnostic=>({ok:false,line,message});
const natural = (t:Token|undefined)=>t && /^(0|[1-9][0-9]{0,3})$/.test(t.value)
  ? Number(t.value) : NaN;

export function parse(source:string):Parsed {
  if(source.length>2048)return fail(1,"File exceeds 2,048 characters.");
  if(source.includes("\r"))return fail(1,"Use LF line breaks.");
  let slice:Token|undefined;
  let bays:number|undefined;
  let start=0;
  const blocks:Item[]=[];
  const lines=source.split("\n");
  for(const [index,text] of lines.entries()){
    const line=index+1;
    const prefix=text.split("#")[0]!;
    const tokens:Token[]=[];
    for(const m of prefix.matchAll(/\S+/g)){
      const from=start+m.index!;
      tokens.push({value:m[0],from,to:from+m[0].length,line});
    }
    start+=text.length+1;
    const op=tokens[0];
    if(!op)continue;
    const value=natural(tokens[1]);
    if(op.value==="bays"){
      if(bays!==undefined)return fail(line,"Use just one bays line.");
      if(tokens.length!==2||!(value>=1&&value<=8))return fail(line,"Choose 1 to 8 bays.");
      bays=value;
    }else if(op.value==="slice"){
      if(slice)return fail(line,"Use just one slice line.");
      if(tokens.length!==2||!(value>=0&&value<=300))return fail(line,"Slice height must be 0 to 300 cm.");
      slice=tokens[1]!;
    }else if(op.value==="block"){
      const id=tokens[1]?.value as Label;
      if(tokens.length!==6||!letters.includes(id))return fail(line,"Expected block, A/B/C, x, z, base, top.");
      if(blocks.some(b=>b.id===id))return fail(line,"Each block needs a different letter.");
      const fields=tokens.slice(2);
      const [x,z,low,high]=fields.map(natural) as [number,number,number,number];
      if(!(x>=100&&x<=1100&&z>=100&&z<=500))return fail(line,"Keep the 2 m squares inside the floor.");
      if(!(low>=0&&high<=300&&high>low))return fail(line,"Use whole centimetres with 0 ≤ base < top ≤ 300.");
      if(blocks.some(b=>Math.abs(x-b.x)<200&&Math.abs(z-b.z)<200))
        return fail(line,"Block footprints must be separate.");
      blocks.push({id,x,z,low,high,fields,row:{from:op.from,to:fields[3]!.to,line}});
    }else return fail(line,"Expected bays, slice or block.");
  }
  if(!slice||bays===undefined||blocks.length!==3)
    return fail(lines.length,"Include bays, slice and blocks A, B and C.");
  return {ok:true,scene:{source,bays,height:natural(slice),slice,blocks}};
}

export function requireScene(source:string){
  const result=parse(source);
  if(!result.ok)throw Error("Line "+result.line+" • "+result.message);
  return result.scene;
}

export function replaceToken(source:string,t:Token,value:number){
  if(source.slice(t.from,t.to)!==t.value||!Number.isInteger(value))throw Error("Stale edit");
  return source.slice(0,t.from)+value+source.slice(t.to);
}

export const hits=(s:Scene)=>s.blocks.filter(b=>b.low<=s.height&&s.height<b.high)
  .map(b=>b.id).sort();

export function shapeKey(s:Scene){
  return JSON.stringify([s.bays,...[...s.blocks].sort((a,b)=>a.id.localeCompare(b.id))
    .map(({id,x,z,low,high})=>[id,x,z,low,high])]);
}

export function selectedAt(s:Scene,offset:number){
  return s.blocks.find(b=>offset>=b.row.from&&offset<=b.row.to)?.id;
}
