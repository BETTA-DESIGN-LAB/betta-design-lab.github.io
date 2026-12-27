import type {Part} from '@bdl/geometry';
import {packPlates} from '../../box/src/parts.ts';
import type {Result} from './geometry.ts';
/** Proxy per corpo e decorazioni: conserva allineamento e quota degli intarsi. */
export function pack(result:Result,separate:boolean,width:number,depth:number){
 const groups:Part[][]=separate?result.parts.map(p=>[p]):[result.face,...result.parts.filter(p=>p.id==='stand').map(p=>[p])];
 const proxies=groups.map(items=>{
  const positions=new Float32Array(items.reduce((n,p)=>n+p.mesh.positions.length,0)),indices=new Uint32Array(items.reduce((n,p)=>n+p.mesh.indices.length,0));let v=0,f=0;
  for(const p of items){positions.set(p.mesh.positions,v);indices.set(p.mesh.indices.map(i=>i+v/3),f);v+=p.mesh.positions.length;f+=p.mesh.indices.length;}
  return{...items[0],mesh:{positions,indices}};
 });
 const packed=packPlates(proxies,width,depth);
 return{oversized:packed.oversized,plates:packed.plates.map(items=>({parts:items.flatMap(proxy=>{const group=groups.find(g=>g[0].id===proxy.id)!;let offset=0;return group.map(p=>{const positions=proxy.mesh.positions.slice(offset,offset+p.mesh.positions.length);offset+=p.mesh.positions.length;return{...p,mesh:{positions,indices:p.mesh.indices}};});}),objectGroups:items.map(proxy=>({name:proxy.name,partIds:groups.find(g=>g[0].id===proxy.id)!.map(p=>p.id)}))}))};
}
