import assert from 'node:assert/strict';
import {loadManifold,type Part,type Vec2} from '@bdl/geometry';
import {build} from '../apps/christmas/src/geometry.ts';
import {DEFAULTS} from '../apps/christmas/src/params.ts';
import type {SvgArtwork} from '../apps/coaster/src/svg.ts';
const M=await loadManifold();
// Long lettering with counters and descenders: containment must use the
// actual outline, not merely the ornament's rectangular bounds.
const art:SvgArtwork={name:'Long descenders',shapes:Array.from({length:16},(_,i):Vec2[][]=>[
 [[i*2,0],[i*2+1.5,0],[i*2+1.5,3],[i*2,3]],
 [[i*2+.4,1],[i*2+1.1,1],[i*2+1.1,2],[i*2+.4,2]],
]).concat([[[[1,-2],[1.5,-2],[1.5,0],[1,0]]]])};
const solid=(p:Part)=>{const mesh=new M.Mesh({numProp:3,vertProperties:p.mesh.positions,triVerts:p.mesh.indices});mesh.merge();return new M.Manifold(mesh);};
let cases=0;
for(const size of [35,75,160])for(const style of ['solid','outline','snow'] as const)for(const mode of ['relief','inlay','engrave'] as const)for(const moved of [false,true]){
 const p={...DEFAULTS,shape:'gingerbread' as const,size,style,mode,scale:200,text:'Giorgio gy',angle:moved?35:0,x:moved?70:0,y:moved?70:0};
 const clean=solid(build(M,{...p,text:'',style:'solid'}).parts[0]);
 const envelope=clean.slice(.1);
 for(const seated of [false,true]){
  const result=build(M,p,{text:art},seated);
  assert(result.parts.length>0);
  for(const part of result.parts){const m=solid(part);assert.equal(m.status(),'NoError');assert(m.volume()>0);
   const footprint=m.project(),outside=footprint.subtract(envelope);
   assert(outside.area()<.002,`Text extends outside gingerbread: ${size}/${style}/${mode}/${moved}/${seated}/${part.id}`);
   outside.delete();footprint.delete();m.delete();
  }
  cases++;
 }
 envelope.delete();clean.delete();
}
console.log(`Natale: ${cases} controlli di adattamento alla sagoma superati.`);
