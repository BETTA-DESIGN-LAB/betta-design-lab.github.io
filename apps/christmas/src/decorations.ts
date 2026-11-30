export interface SymbolSettings {
 id:string;icon:string;name:string;x:number;y:number;size:number;angle:number;thicken:number;color:string;filled:boolean;
}
/** Small metadata in the shared link; uploaded SVG artwork stays in the session. */
export function readSymbols(value:unknown):SymbolSettings[]{
 try{
  const parsed=JSON.parse(String(value||'[]'));if(!Array.isArray(parsed))return [];
  const ids=new Set<string>(),result:SymbolSettings[]=[];
  for(const item of parsed.slice(0,20)){
   if(!item||typeof item!=='object'||!/^icon-[a-z0-9-]{1,32}$/.test(item.id)||ids.has(item.id))continue;
   ids.add(item.id);
   const number=(key:string,fallback:number,min:number,max:number)=>typeof item[key]==='number'&&Number.isFinite(item[key])?Math.min(max,Math.max(min,item[key])):fallback;
   result.push({id:item.id,icon:String(item.icon??'').slice(0,40),name:String(item.name??'Simbolo').slice(0,80),x:number('x',0,-80,80),y:number('y',0,-80,80),size:number('size',15,3,100),angle:number('angle',0,-180,180),thicken:number('thicken',0,0,2),color:/^#[0-9a-f]{6}$/i.test(item.color)?item.color:'#ffffff',filled:item.filled===true});
  }
  return result;
 }catch{return [];}
}
export function symbolForPart(value:string,id:string):SymbolSettings|undefined{return readSymbols(value).find(symbol=>id.startsWith('symbol-'+symbol.id+'-'));}
