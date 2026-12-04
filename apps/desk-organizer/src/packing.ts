import type {Part} from '@bdl/geometry';
import {arrange,type Placements} from '../../box/src/placement.ts';
import {logoParent} from './logos.ts';
/** Corpo e SVG vengono mossi e disposti come un solo oggetto composto. */
export function packOrganizer(parts:readonly Part[],width:number,depth:number,pinned:Placements){
 const groups=new Map<string,Part[]>();for(const p of parts){const id=logoParent(p.id);groups.set(id,[...(groups.get(id)??[]),p]);}
 const proxies=[...groups].map(([id,items])=>{
  const positions=new Float32Array(items.reduce((n,p)=>n+p.mesh.positions.length,0)),indices=new Uint32Array(items.reduce((n,p)=>n+p.mesh.indices.length,0));let v=0,t=0;
  for(const p of items){positions.set(p.mesh.positions,v);indices.set(p.mesh.indices.map(i=>i+v/3),t);v+=p.mesh.positions.length;t+=p.mesh.indices.length;}
  return {...items.find(p=>p.id===id)!,id,mesh:{positions,indices}};
 });
 const layout=arrange(proxies,width,depth,pinned);
 return {...layout,plates:layout.plates.map(plate=>plate.flatMap(proxy=>{let offset=0;return groups.get(proxy.id)!.map(p=>{const positions=proxy.mesh.positions.slice(offset,offset+p.mesh.positions.length);offset+=p.mesh.positions.length;return {...p,mesh:{positions,indices:p.mesh.indices}};});}))};
}
export function objectGroups(parts:readonly Part[]){const ids=[...new Set(parts.map(p=>logoParent(p.id)))];return ids.map(id=>({name:parts.find(p=>p.id===id)?.name??id,partIds:parts.filter(p=>logoParent(p.id)===id).map(p=>p.id)}));}
