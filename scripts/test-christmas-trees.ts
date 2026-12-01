import assert from 'node:assert/strict';
import {loadManifold,bounds,type Part} from '@bdl/geometry';
import {build,printParts} from '../apps/christmas/src/geometry.ts';
import {DEFAULTS,sanitize,type Params} from '../apps/christmas/src/params.ts';
import {treeRadius} from '../apps/christmas/src/tree.ts';
import {to3MF,toSTL} from '@bdl/export';
import {unzipSync,strFromU8} from 'fflate';
const M=await loadManifold();
function manifold(part:Part){const mesh=new M.Mesh({numProp:3,vertProperties:part.mesh.positions,triVerts:part.mesh.indices});mesh.merge();return new M.Manifold(mesh);}
function valid(parts:Part[]){assert(parts.length);for(const part of parts){const solid=manifold(part);assert.equal(solid.status(),'NoError',part.id);assert(solid.volume()>0,part.id);solid.delete();}}
const artwork={name:'Test',shapes:[[[[-1,-.4],[1,-.4],[1,.4],[-1,.4]] as [number,number][]]]};
assert.equal(sanitize({...DEFAULTS,model:'tree3d',thickness:2,wall:1.2,relief:1.6}).relief,1.6,'Tree decoration depth is independent of flat and sphere walls');
const base:Params={...DEFAULTS,model:'tree3d',text:'',loop:false};
const waves={...base,treeStyle:'waves' as const,treeHeight:120,treeDiameter:60,treeDepth:2};
const notch=(phase:number)=>{const t=phase/waves.treeTiers,cone=2.4+(waves.treeDiameter/2-2.4)*(1-t)**.96;return (cone-treeRadius(waves,t*waves.treeHeight,Math.PI/10))/(1-t);};
assert(notch(.75)>notch(.25)*2,'Wave tiers have a long skirt and short return, not symmetric bulges');
assert(Math.abs(treeRadius(waves,120*.18,0)-treeRadius(waves,120*.18,Math.PI/5))>1,'Tier edges must visibly undulate around the tree');
const volumes:number[]=[];
for(const treeStyle of ['spiral','waves','ribs','mixed'] as const){
 const p={...base,treeStyle};const {parts}=build(M,p);valid(parts);
 const body=parts.find(p=>p.id==='tree-0')!,star=parts.find(p=>p.id==='tree-star-0')!;
 assert(body&&star);const b=bounds([body]);assert.equal(b.min[2],0);assert(Math.abs(b.max[2]-p.treeHeight)<.001);assert(Math.abs(b.max[0]-b.min[0]-p.treeDiameter)<.01);
 const bodyM=manifold(body),starM=manifold(star),collision=bodyM.intersect(starM);assert(collision.volume()<1e-5,'Topper fits its socket without interference');collision.delete();bodyM.delete();starM.delete();
 const solid=manifold(body);volumes.push(solid.volume());const chunks=solid.decompose();assert.equal(chunks.length,1);chunks.forEach(c=>c.delete());solid.delete();
 const noStar=build(M,{...p,treeStar:false});assert(!noStar.parts.some(p=>p.id.startsWith('tree-star')));valid(noStar.parts);
 const loop=build(M,{...p,loop:true});valid(loop.parts);assert.notDeepEqual(loop.parts.find(p=>p.id==='tree-0')!.mesh,body.mesh);const loopBody=manifold(loop.parts.find(p=>p.id==='tree-0')!),loopStar=manifold(loop.parts.find(p=>p.id==='tree-star-0')!),overlap=loopBody.intersect(loopStar);assert(overlap.volume()<1e-5);overlap.delete();loopBody.delete();loopStar.delete();
 for(const part of printParts(parts)){valid([part]);assert(Math.abs(bounds([part]).min[2])<.001,'All separated pieces rest on the plate');}
}
assert.equal(new Set(volumes.map(v=>Math.round(v))).size,4,'The four designs must have different geometry');
for(const mode of ['relief','inlay','engrave'] as const){
 for(const seated of [false,true]){
  const p={...base,treeHeight:90,treeDiameter:50,text:'gy\nNatale',mode};
  const result=build(M,p,{text:artwork},seated);valid(result.parts);
  assert.equal(result.parts.some(p=>p.id.startsWith('text-')),mode!=='engrave');
  const empty=build(M,{...p,text:''}),body=manifold(result.parts.find(p=>p.id==='tree-0')!),clean=manifold(empty.parts.find(p=>p.id==='tree-0')!);
  if(mode!=='relief'||seated)assert(body.volume()<clean.volume(),'Engraving, inlay and assembly seats remove material');
  body.delete();clean.delete();
  assert(toSTL(result.parts).length>84);const zip=unzipSync(to3MF(result.parts));assert(strFromU8(zip['3D/3dmodel.model']).includes('Alberello'));
 }
}
const symbol={id:'icon-test',icon:'heart',name:'Cuore',filled:true,x:70,y:70,size:30,angle:15,thicken:.2,color:'#ffffff'};
valid(build(M,{...base,symbols:JSON.stringify([symbol]),treeStar:false},{symbols:[{id:symbol.id,artwork}]}).parts);
for(const treeStyle of ['spiral','waves','ribs','mixed'] as const)for(const mode of ['relief','inlay','engrave'] as const){
 const p={...base,treeStyle,mode,connection:'pins' as const,text:'Test',treeHeight:90,treeDiameter:50};
 valid(build(M,p,{text:artwork,extra:artwork},true).parts);
}
for(const treeStyle of ['spiral','waves','ribs','mixed'] as const){
 const p=sanitize({...base,treeStyle,treeHeight:60,treeDiameter:35,treeDepth:8,treeTiers:8,treeRibs:32,treeTwist:300,starSize:40,clearance:.3});valid(build(M,p).parts);
 assert(treeRadius(p,p.treeHeight,0)>1);
}
assert.equal(sanitize({...base,treeHeight:Infinity,treeDiameter:999,treeStyle:'bad' as Params['treeStyle']}).treeDiameter,160);
console.log('Natale: quattro alberelli 3D, stelle, anelli, decorazioni, sedi, estremi e file di stampa verificati.');
