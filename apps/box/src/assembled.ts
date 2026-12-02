import type {Part} from '@bdl/geometry';
import {packPlates} from './parts.ts';

/** Dispone corpo e coperchio indipendenti, mantenendo ciascun disegno nella propria sede. */
export function assembledPlates(parts:readonly Part[],model:string,width:number,depth:number){
 const groups=new Map<string,Part[]>();
 for(const part of parts){
  const face=/^art-(lid|front|back|left|right)-/.exec(part.id)?.[1];
  const parent=face?(model==='drawer'?(face==='front'?'body':'case'):(face==='lid'?'lid':'body')):part.id;
  const id=parts.some(p=>p.id===parent)?parent:part.id;
  groups.set(id,[...(groups.get(id)??[]),part]);
 }
 const proxies=[...groups].map(([id,items])=>{
  const positions=new Float32Array(items.reduce((n,p)=>n+p.mesh.positions.length,0));
  const indices=new Uint32Array(items.reduce((n,p)=>n+p.mesh.indices.length,0));
  let v=0,t=0;for(const p of items){positions.set(p.mesh.positions,v);indices.set(p.mesh.indices.map(i=>i+v/3),t);v+=p.mesh.positions.length;t+=p.mesh.indices.length;}
  return {...items.find(p=>p.id===id)!,id,mesh:{positions,indices}};
 });
 const packed=packPlates(proxies,width,depth);
 return {...packed,plates:packed.plates.map(plate=>({
  parts:plate.flatMap(proxy=>{let offset=0;return groups.get(proxy.id)!.map(p=>{const positions=proxy.mesh.positions.slice(offset,offset+p.mesh.positions.length);offset+=p.mesh.positions.length;return {...p,mesh:{positions,indices:p.mesh.indices}};});}),
  objectGroups:plate.map(proxy=>({name:proxy.name,partIds:groups.get(proxy.id)!.map(p=>p.id)})),
 }))};
}
