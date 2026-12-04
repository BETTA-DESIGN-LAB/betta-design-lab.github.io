import type {Part} from '@bdl/geometry';
import {arrange,type Placements} from '../../box/src/placement.ts';
import {logoParent,type Logos} from './logos.ts';
/** Corpo e SVG vengono mossi e disposti come un solo oggetto composto. */
export function packOrganizer(parts:readonly Part[],width:number,depth:number,pinned:Placements,logos:Logos={}){
 const groups=new Map<string,Part[]>();for(const p of parts){const parent=logoParent(p.id),id=p.id!==parent&&logos[parent]?.separate&&logos[parent]?.mode!=='engrave'?p.id:parent;groups.set(id,[...(groups.get(id)??[]),p]);}
 const proxies=[...groups].map(([id,items])=>{
  const positions=new Float32Array(items.reduce((n,p)=>n+p.mesh.positions.length,0)),indices=new Uint32Array(items.reduce((n,p)=>n+p.mesh.indices.length,0));let v=0,t=0;
  for(const p of items){positions.set(p.mesh.positions,v);indices.set(p.mesh.indices.map(i=>i+v/3),t);v+=p.mesh.positions.length;t+=p.mesh.indices.length;}
  return {...(items.find(p=>p.id===id)??items[0]),id,mesh:{positions,indices}};
 });
 const layout=arrange(proxies,width,depth,pinned);
 return {...layout,plates:layout.plates.map(plate=>plate.flatMap(proxy=>{let offset=0;return groups.get(proxy.id)!.map(p=>{const positions=proxy.mesh.positions.slice(offset,offset+p.mesh.positions.length);offset+=p.mesh.positions.length;return {...p,mesh:{positions,indices:p.mesh.indices}};});}))};
}
export function objectGroups(parts:readonly Part[],logos:Logos={}){
 const group=(id:string)=>logos[logoParent(id)]?.separate&&logos[logoParent(id)]?.mode!=='engrave'?id:logoParent(id);const ids=[...new Set(parts.map(p=>group(p.id)))];return ids.map(id=>({name:parts.find(p=>p.id===id)?.name??id,partIds:parts.filter(p=>group(p.id)===id).map(p=>p.id)}));}
