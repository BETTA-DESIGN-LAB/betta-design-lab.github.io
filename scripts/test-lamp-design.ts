import assert from 'node:assert/strict';
import {loadManifold,Scope,bounds,type Part} from '@bdl/geometry';
import {build,LED} from '../apps/lamp/src/geometry.ts';
import {attachment,ATTACH} from '../apps/lamp/src/attachment.ts';
import {DEFAULTS,SHAPES,TEXTURES,BASES,PRESETS,sanitize,type Shape,type Texture,type BaseStyle} from '../apps/lamp/src/params.ts';
import {reliefAt,radiusAt,zone} from '../apps/lamp/src/design.ts';
import {groundPart} from '../apps/coaster/src/parts.ts';
import {to3MF,toSTL} from '@bdl/export';
import {baseLift} from '../apps/lamp/src/base-design.ts';
const M=await loadManifold();
const solid=(s:Scope,p:Part)=>{const mesh=new M.Mesh({numProp:3,vertProperties:p.mesh.positions,triVerts:p.mesh.indices});mesh.merge();return s.t(new M.Manifold(mesh));};
let count=0;
for(const shape of Object.keys(SHAPES) as Shape[])for(const texture of Object.keys(TEXTURES) as Texture[]){
 const p=sanitize({...DEFAULTS,shape,texture,waves:16,textureRows:4,patternStart:15,patternEnd:90}),r=build(M,p),s=new Scope();
 try{
  for(const part of r.parts){const m=solid(s,part);assert.equal(m.status(),'NoError',shape+' '+texture);assert.ok(m.volume()>0);assert.equal(m.decompose().map(x=>s.t(x)).length,1);assert.ok(Math.abs(bounds([groundPart(part)]).min[2])<.001);}
  const neck=s.t(s.t(attachment(M,s).shadeNeck().rotate([0,0,ATTACH.rotation])).translate([0,0,baseLift(p)+ATTACH.shoulder]));
  assert.ok(s.t(neck.subtract(solid(s,r.parts[1]))).volume()<.02,'Collare protetto '+shape+' '+texture);
 }finally{s.free();}count++;
}
for(const baseStyle of Object.keys(BASES)as BaseStyle[]){
 const p={...DEFAULTS,baseStyle},lift=baseLift(p),r=build(M,p),s=new Scope();try{
  const base=solid(s,r.parts[0]),lens=s.t(s.t(M.Manifold.cylinder(LED.height,LED.diameter/2,LED.diameter/2,96)).translate([0,0,lift+LED.floor]));
  assert.ok(s.t(lens.intersect(base)).volume()<.001,'LED libero '+baseStyle);
  const channel=s.t(s.t(M.Manifold.cube([6,125,5],true)).translate([0,-70,lift+LED.floor+3]));
  assert.ok(s.t(channel.intersect(base)).volume()<.001,'Cavo al bordo '+baseStyle);
  const male=s.t(attachment(M,s).male().translate([0,0,baseLift(p)+ATTACH.shoulder]));
  assert.ok(s.t(male.subtract(base)).volume()<.001,'Baionetta invariata '+baseStyle);
  assert.ok(to3MF(r.parts.map(groundPart)).length>100);
  assert.ok(toSTL(r.parts.map(groundPart)).length>84);
 }finally{s.free();}
}
for(const preset of PRESETS)assert.equal(build(M,sanitize({...DEFAULTS,...preset.params})).parts.length,2,preset.name);
const p=sanitize({...DEFAULTS,texture:'ribs',patternStart:45,patternEnd:90});
assert.equal(zone(p,20),0);assert.equal(reliefAt(p,0,35),0);assert.ok(reliefAt(p,0,110)>0);assert.equal(reliefAt(p,0,p.height),0);
assert.notEqual(radiusAt({...p,shape:'dome'},120),radiusAt({...p,shape:'drop'},120));
assert.equal(sanitize({...p,waves:Infinity}).waves,DEFAULTS.waves);
assert.ok(sanitize({...p,patternStart:90,patternEnd:10}).patternEnd>=95);
for(const texture of ['slots','diamonds']as const){const s=new Scope();try{
 const plain=build(M,{...DEFAULTS,texture:'smooth'}),holes=build(M,{...DEFAULTS,texture,waves:12,textureRows:3});
 assert.ok(solid(s,holes.parts[1]).volume()<solid(s,plain.parts[1]).volume(),'Trafori realmente sottratti');
}finally{s.free();}}
console.log('Lampade design: '+count+' forme/finiture, sette basi scolpite, preset, trafori, fasce, collare, LED, cavo ed export verificati.');
