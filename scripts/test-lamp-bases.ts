import assert from 'node:assert/strict';
import {loadManifold,Scope,bounds,type Part} from '@bdl/geometry';
import {build,LED} from '../apps/lamp/src/geometry.ts';
import {DEFAULTS,BASES,type BaseStyle} from '../apps/lamp/src/params.ts';
import {baseLift} from '../apps/lamp/src/base-design.ts';
const M=await loadManifold();let count=0;
for(const baseStyle of Object.keys(BASES)as BaseStyle[])for(const [baseHeight,baseWidth]of [[25,90],[25,150],[120,90],[120,150]]){
 const p={...DEFAULTS,shape:'cylinder' as const,texture:'smooth' as const,height:100,diameter:100,baseStyle,baseHeight,baseWidth},lift=baseLift(p),r=build(M,p),s=new Scope(),t=<T extends {delete():void}>(v:T)=>s.t(v);
 try{
  const solid=(p:Part)=>{const mesh=new M.Mesh({numProp:3,vertProperties:p.mesh.positions,triVerts:p.mesh.indices});mesh.merge();return t(new M.Manifold(mesh));};
  const base=solid(r.parts[0]);assert.equal(base.status(),'NoError');assert.equal(base.decompose().map(t).length,1);assert.ok(Math.abs(bounds([r.parts[0]]).min[2])<.001);
  const module=t(t(M.Manifold.cylinder(LED.height,LED.diameter/2,LED.diameter/2,96)).translate([0,0,lift+LED.floor]));
  const wire=t(t(t(M.Manifold.cylinder(95,3,3,48)).rotate([90,0,0])).translate([0,0,lift+LED.floor+3]));
  for(const rise of [0,5,20])for(const part of [module,wire])assert.ok(t(t(part.translate([0,0,rise])).intersect(base)).volume()<.001,baseStyle+' inserimento kit cablato');
  if(lift){const air=t(t(M.Manifold.cube([80,4,.3],true)).translate([60,0,lift+3.3]));assert.ok(t(base.intersect(air)).volume()<.001,'Ventilazione al bordo');}
  count++;
 }finally{s.free();}
}
console.log('Lampade: '+count+' estremi dimensionali delle basi, LED, cavo cablato, ventilazione e appoggio verificati.');
